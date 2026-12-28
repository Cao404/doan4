import { prisma } from '../config/database.js';
import type { VehicleType } from '../generated/prisma/client.js';
import { openSessionWhere, peakOccupancy, reservationIntervals } from './business-rules.js';

export type ReportFilter = {
  from?: Date;
  to?: Date;
  vehicleType?: VehicleType;
};

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const toVnDateKey = (date: Date) => new Date(date.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
const toVnHour = (date: Date) => new Date(date.getTime() + VN_OFFSET_MS).getUTCHours();

const dateRange = (from?: Date, to?: Date) =>
  from || to
    ? {
        ...(from ? { gte: from } : {}),
        ...(to ? { lte: to } : {}),
      }
    : undefined;

export const reportService = {
  async dashboard() {
    const now = new Date(), soon = new Date(Date.now() + 7 * 86400000);
    const [residents, vehicles, activeTickets, expiredTickets, expiring, parked, revenue, violations, capacity] = await Promise.all([
      prisma.resident.count(), prisma.vehicle.count(),
      prisma.parkingTicket.count({ where: { status: { in: ['ACTIVE', 'PENDING'] }, startDate: { lte: now }, endDate: { gt: now } } }),
      prisma.parkingTicket.count({ where: { OR: [{ status: 'EXPIRED' }, { status: { in: ['ACTIVE', 'PENDING', 'LOCKED'] }, endDate: { lte: now } }] } }),
      prisma.parkingTicket.count({ where: { status: { in: ['ACTIVE', 'PENDING'] }, startDate: { lte: now }, endDate: { gt: now, lte: soon } } }),
      prisma.parkingSession.findMany({ where: openSessionWhere, select: { vehicleId: true }, distinct: ['vehicleId'] }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { status: 'PAID' } }),
      prisma.violation.count({ where: { status: 'OPEN' } }),
      prisma.parkingArea.aggregate({ _sum: { capacity: true }, where: { status: 'ACTIVE' } }),
    ]);
    const totalCapacity = capacity._sum.capacity ?? 0;
    return { residents, vehicles, activeTickets, expiredTickets, expiringTickets: expiring, vehiclesParking: parked.length, revenue: revenue._sum.amount ?? 0, openViolations: violations, parkingUsageRate: totalCapacity ? Number((parked.length / totalCapacity * 100).toFixed(2)) : 0 };
  },
  revenue(filter: ReportFilter = {}) {
    const paidAt = dateRange(filter.from, filter.to);
    return prisma.payment.groupBy({
      by: ['method'],
      where: {
        status: 'PAID',
        ...(paidAt ? { paidAt } : {}),
        ...(filter.vehicleType ? { registration: { vehicle: { type: filter.vehicleType } } } : {}),
      },
      _sum: { amount: true },
      _count: true,
    });
  },
  async parking(filter: ReportFilter = {}) {
    const areas = await prisma.parkingArea.findMany({ orderBy: { id: 'asc' } });
    const now = new Date();
    const checkInAt = dateRange(filter.from, filter.to);
    const vehicleWhere = filter.vehicleType ? { vehicle: { type: filter.vehicleType } } : {};
    return Promise.all(
      areas.map(async (area) => {
        const [occupied, periodSessions, activeTickets] = await Promise.all([
          prisma.parkingSession.findMany({
            where: { areaId: area.id, ...openSessionWhere, ...vehicleWhere },
            select: { vehicleId: true },
            distinct: ['vehicleId'],
          }),
          prisma.parkingSession.count({
            where: { areaId: area.id, ...(checkInAt ? { checkInAt } : {}), ...vehicleWhere },
          }),
          prisma.parkingTicket.count({
            where: {
              areaId: area.id,
              status: { in: ['ACTIVE', 'PENDING'] },
              startDate: { lte: now },
              endDate: { gt: now },
              ...vehicleWhere,
            },
          }),
        ]);
        return {
          ...area,
          _count: { sessions: occupied.length },
          periodSessions,
          activeTickets,
        };
      }),
    );
  },
  violations(filter: ReportFilter = {}) {
    const occurredAt = dateRange(filter.from, filter.to);
    return prisma.violation.groupBy({
      by: ['type', 'status'],
      where: {
        ...(occurredAt ? { occurredAt } : {}),
        ...(filter.vehicleType ? { vehicle: { type: filter.vehicleType } } : {}),
      },
      _count: true,
    });
  },
  async revenueTrend(filter: ReportFilter = {}) {
    const paidAt = dateRange(filter.from, filter.to);
    const payments = await prisma.payment.findMany({
      where: {
        status: 'PAID',
        ...(paidAt ? { paidAt } : {}),
        ...(filter.vehicleType ? { registration: { vehicle: { type: filter.vehicleType } } } : {}),
      },
      select: { amount: true, method: true, paidAt: true, createdAt: true },
      orderBy: { paidAt: 'asc' },
    });

    const dailyMap = new Map<
      string,
      { date: string; revenue: number; count: number; cashRevenue: number; bankTransferRevenue: number }
    >();

    for (const payment of payments) {
      const effectiveAt = payment.paidAt ?? payment.createdAt;
      const date = toVnDateKey(effectiveAt);
      const amount = Number(payment.amount);
      const bucket = dailyMap.get(date) ?? {
        date,
        revenue: 0,
        count: 0,
        cashRevenue: 0,
        bankTransferRevenue: 0,
      };
      bucket.revenue += amount;
      bucket.count += 1;
      if (payment.method === 'CASH') bucket.cashRevenue += amount;
      else if (payment.method === 'BANK_TRANSFER') bucket.bankTransferRevenue += amount;
      dailyMap.set(date, bucket);
    }

    const items = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
    const totalRevenue = items.reduce((sum, item) => sum + item.revenue, 0);
    const totalCount = items.reduce((sum, item) => sum + item.count, 0);

    return {
      items,
      summary: { totalRevenue, totalCount },
    };
  },
  async peakHours(filter: ReportFilter = {}) {
    const range = dateRange(filter.from, filter.to);
    const vehicleWhere = filter.vehicleType ? { vehicle: { type: filter.vehicleType } } : {};
    const [checkInSessions, checkOutSessions] = await Promise.all([
      prisma.parkingSession.findMany({
        where: { ...(range ? { checkInAt: range } : {}), ...vehicleWhere },
        select: { checkInAt: true },
      }),
      prisma.parkingSession.findMany({
        where: { checkOutAt: range ?? { not: null }, ...vehicleWhere },
        select: { checkOutAt: true },
      }),
    ]);

    const hours = Array.from({ length: 24 }, (_, hour) => ({
      hour,
      label: `${String(hour).padStart(2, '0')}:00`,
      checkIns: 0,
      checkOuts: 0,
      total: 0,
    }));

    for (const row of checkInSessions) {
      const hour = toVnHour(row.checkInAt);
      hours[hour]!.checkIns += 1;
      hours[hour]!.total += 1;
    }
    for (const row of checkOutSessions) {
      if (!row.checkOutAt) continue;
      const hour = toVnHour(row.checkOutAt);
      hours[hour]!.checkOuts += 1;
      hours[hour]!.total += 1;
    }

    let peakHour = hours[0]!;
    for (const bucket of hours) {
      if (bucket.total > peakHour.total) peakHour = bucket;
    }

    return {
      hours,
      summary: {
        totalCheckIns: checkInSessions.length,
        totalCheckOuts: checkOutSessions.length,
        peakHour: peakHour.total > 0 ? peakHour : null,
      },
    };
  },
  async capacityForecast(days = 30) {
    const now = new Date();
    const forecastEnd = new Date(now.getTime() + days * 86400000);
    const areas = await prisma.parkingArea.findMany({ orderBy: { id: 'asc' } });

    const items = await Promise.all(
      areas.map(async (area) => {
        const intervals = await reservationIntervals(prisma, area.id, now);
        const peakReserved = peakOccupancy(intervals, now, forecastEnd);
        const utilizationRate = area.capacity > 0 ? Number(((peakReserved / area.capacity) * 100).toFixed(2)) : 0;
        const availablePeakSlots = Math.max(0, area.capacity - peakReserved);
        const nearCapacity = area.status === 'ACTIVE' && utilizationRate >= 85;
        return {
          areaId: area.id,
          code: area.code,
          name: area.name,
          location: area.location,
          status: area.status,
          capacity: area.capacity,
          peakReserved,
          availablePeakSlots,
          utilizationRate,
          nearCapacity,
          reservationIntervalsCount: intervals.length,
        };
      }),
    );

    const activeItems = items.filter((item) => item.status === 'ACTIVE');
    return {
      areas: items,
      summary: {
        horizonDays: days,
        from: now.toISOString(),
        to: forecastEnd.toISOString(),
        totalAreas: items.length,
        nearCapacityAreas: activeItems.filter((item) => item.nearCapacity).length,
        totalCapacity: activeItems.reduce((sum, item) => sum + item.capacity, 0),
        totalPeakReserved: activeItems.reduce((sum, item) => sum + item.peakReserved, 0),
      },
    };
  },
};
