import { prisma } from '../config/database.js';
import type { VehicleType } from '../generated/prisma/client.js';
import { openSessionWhere } from './business-rules.js';

export type ReportFilter = {
  from?: Date;
  to?: Date;
  vehicleType?: VehicleType;
};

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
};
