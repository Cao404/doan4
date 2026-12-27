import { prisma } from '../src/config/database.js';
import { ACTIVE_TICKET_KEY, OPEN_SESSION_KEY } from '../src/constants/index.js';
import { occupiedVehicles, peakOccupancy, reservationIntervals } from '../src/services/business-rules.js';

// Read-only diagnostics. Never infer or rewrite a historical checkout from elapsed time.
const isJsonOutput = process.argv.includes('--json');

try {
  const now = new Date();
  const [
    unclosedAbnormal,
    paidWithoutTicket,
    cancelledWithPayment,
    missingResidentProfile,
    overdueStatus,
    areas,
    parkingOrKeyedSessions,
    activeTickets,
    auditLogGroups,
  ] = await Promise.all([
    prisma.parkingSession.findMany({ where: { status: 'ABNORMAL', checkOutAt: null }, select: { id: true, vehicleId: true } }),
    prisma.payment.findMany({ where: { status: 'PAID', ticketId: null }, select: { id: true, registrationId: true } }),
    prisma.parkingRegistration.findMany({ where: { status: 'CANCELLED', payments: { some: { status: 'PAID' } } }, select: { id: true } }),
    prisma.user.findMany({ where: { role: 'RESIDENT', resident: { is: null } }, select: { id: true } }),
    prisma.parkingTicket.count({ where: { status: { in: ['ACTIVE', 'PENDING', 'LOCKED'] }, endDate: { lte: now } } }),
    prisma.parkingArea.findMany({ select: { id: true, capacity: true } }),
    prisma.parkingSession.findMany({
      where: { OR: [{ status: 'PARKING' }, { openVehicleKey: { not: null } }] },
      select: { id: true, vehicleId: true, status: true, openVehicleKey: true },
    }),
    prisma.parkingTicket.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, vehicleId: true, status: true, activeVehicleKey: true },
    }),
    prisma.auditLog.groupBy({
      by: ['action'],
      _count: { _all: true },
      orderBy: { action: 'asc' },
    }),
  ]);

  const capacityConflicts = [];
  for (const area of areas) {
    const intervals = await reservationIntervals(prisma, area.id, now);
    const reserved = peakOccupancy(intervals, now, new Date('9999-12-31'));
    const parked = await occupiedVehicles(prisma, area.id);
    if (reserved > area.capacity || parked > area.capacity) {
      capacityConflicts.push({ areaId: area.id, capacity: area.capacity, reservedPeak: reserved, parked });
    }
  }

  const overlappingTickets = await prisma.$queryRaw<{ firstId: number; secondId: number }[]>`
    SELECT a.id AS firstId, b.id AS secondId FROM ParkingTicket a JOIN ParkingTicket b
    ON a.vehicleId = b.vehicleId AND a.id < b.id
    WHERE a.status IN ('ACTIVE','LOCKED','PENDING') AND b.status IN ('ACTIVE','LOCKED','PENDING')
    AND a.endDate > ${now} AND b.endDate > ${now}
    AND a.startDate < b.endDate AND b.startDate < a.endDate`;

  const openVehicleKeyMismatches = parkingOrKeyedSessions
    .filter((session) =>
      session.status === 'PARKING'
        ? session.openVehicleKey !== OPEN_SESSION_KEY(session.vehicleId)
        : session.openVehicleKey !== null,
    )
    .map((session) => ({
      id: session.id,
      vehicleId: session.vehicleId,
      status: session.status,
      openVehicleKey: session.openVehicleKey,
      expectedKey: session.status === 'PARKING' ? OPEN_SESSION_KEY(session.vehicleId) : null,
    }));

  const activeTicketsMissingKey = activeTickets
    .filter((ticket) => ticket.activeVehicleKey !== ACTIVE_TICKET_KEY(ticket.vehicleId))
    .map((ticket) => ({
      id: ticket.id,
      vehicleId: ticket.vehicleId,
      status: ticket.status,
      activeVehicleKey: ticket.activeVehicleKey,
      expectedKey: ACTIVE_TICKET_KEY(ticket.vehicleId),
    }));

  const auditLogsByAction = auditLogGroups.map((group) => ({
    action: group.action,
    count: group._count._all,
  }));
  const totalAuditLogs = auditLogsByAction.reduce((sum, item) => sum + item.count, 0);

  const hasIntegrityIssues =
    unclosedAbnormal.length > 0 ||
    paidWithoutTicket.length > 0 ||
    cancelledWithPayment.length > 0 ||
    missingResidentProfile.length > 0 ||
    capacityConflicts.length > 0 ||
    overlappingTickets.length > 0 ||
    openVehicleKeyMismatches.length > 0 ||
    activeTicketsMissingKey.length > 0;

  const report = {
    mode: 'READ_ONLY',
    checkedAt: now.toISOString(),
    hasIntegrityIssues,
    summary: {
      unclosedAbnormalCount: unclosedAbnormal.length,
      paidWithoutTicketCount: paidWithoutTicket.length,
      cancelledWithPaymentCount: cancelledWithPayment.length,
      missingResidentProfileCount: missingResidentProfile.length,
      capacityConflictCount: capacityConflicts.length,
      overlappingTicketCount: overlappingTickets.length,
      openVehicleKeyMismatchCount: openVehicleKeyMismatches.length,
      activeTicketMissingKeyCount: activeTicketsMissingKey.length,
      overdueStatusAwaitingSync: overdueStatus,
      totalAuditLogs,
    },
    unclosedAbnormal,
    paidWithoutTicket,
    cancelledWithPayment,
    missingResidentProfile,
    capacityConflicts,
    overlappingTickets,
    openVehicleKeyMismatches,
    activeTicketsMissingKey,
    auditLogsByAction,
  };

  if (isJsonOutput) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`=== BÁO CÁO KIỂM TOÁN DỮ LIỆU (${report.mode}) ===`);
    console.log(`Thời điểm kiểm tra: ${report.checkedAt}`);
    console.log(`- Phiên ABNORMAL chưa đóng: ${report.summary.unclosedAbnormalCount}`);
    console.log(`- Thanh toán PAID chưa có vé: ${report.summary.paidWithoutTicketCount}`);
    console.log(`- Hồ sơ CANCELLED nhưng đã PAID: ${report.summary.cancelledWithPaymentCount}`);
    console.log(`- Tài khoản RESIDENT thiếu hồ sơ: ${report.summary.missingResidentProfileCount}`);
    console.log(`- Bãi xe vượt sức chứa đặt chỗ/đỗ: ${report.summary.capacityConflictCount}`);
    console.log(`- Vé tháng trùng lặp khoảng hiệu lực: ${report.summary.overlappingTicketCount}`);
    console.log(`- Phiên lệch openVehicleKey so với PARKING: ${report.summary.openVehicleKeyMismatchCount}`);
    console.log(`- Vé ACTIVE mất/lệch activeVehicleKey: ${report.summary.activeTicketMissingKeyCount}`);
    console.log(`- Vé quá hạn chờ đồng bộ trạng thái: ${report.summary.overdueStatusAwaitingSync}`);
    console.log(`- Tổng số bản ghi AuditLog: ${report.summary.totalAuditLogs}`);
    if (auditLogsByAction.length > 0) {
      console.log('\nThống kê AuditLog theo hành động:');
      for (const item of auditLogsByAction) {
        console.log(`  * ${item.action}: ${item.count}`);
      }
    }
    if (hasIntegrityIssues) {
      console.log('\nChi tiết bất thường phát hiện:');
      console.log(JSON.stringify({
        unclosedAbnormal,
        paidWithoutTicket,
        cancelledWithPayment,
        missingResidentProfile,
        capacityConflicts,
        overlappingTickets,
        openVehicleKeyMismatches,
        activeTicketsMissingKey,
      }, null, 2));
    } else {
      console.log('\nKết luận: Không phát hiện sai lệch toàn vẹn dữ liệu.');
    }
  }
} finally {
  await prisma.$disconnect();
}
