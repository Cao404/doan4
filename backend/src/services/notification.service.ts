import { prisma } from '../config/database.js';
import type { NotificationType } from '../generated/prisma/client.js';
import { logger } from '../config/logger.js';
import { AppError, notFound } from '../utils/app-error.js';
import { auditService } from './audit.service.js';
import { transactionOptions } from './business-rules.js';

type BroadcastInput = {
  audience: 'ALL_RESIDENTS' | 'AREA_RESIDENTS' | 'EXPIRING_RESIDENTS' | 'ALL_GUARDS' | 'RESIDENT';
  areaId?: number;
  residentId?: number;
  type: 'SYSTEM' | 'TICKET_EXPIRING' | 'VIOLATION';
  title: string;
  message: string;
};

export const notificationService = {
  async send(userId: number, residentId: number | undefined, type: NotificationType, title: string, message: string, dedupKey?: string) {
    try {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { status: true } });
      if (!user || user.status !== 'ACTIVE') return null;
      return await prisma.notification.create({ data: { userId, residentId, type, title, message, dedupKey } });
    } catch (error: any) {
      if (error?.code === 'P2002') return null;
      logger.error({ err: error, userId, type, dedupKey }, 'Notification delivery failed');
      return null;
    }
  },
  async broadcast(actor: any, input: BroadcastInput) {
    const now = new Date();
    const soon = new Date(now.getTime() + 7 * 86400000);
    const recipients = new Map<number, { userId: number; residentId?: number }>();

    if (input.audience === 'ALL_RESIDENTS') {
      const rows = await prisma.resident.findMany({
        where: { status: 'ACTIVE', user: { status: 'ACTIVE' } },
        select: { id: true, userId: true },
      });
      for (const r of rows) recipients.set(r.userId, { userId: r.userId, residentId: r.id });
    } else if (input.audience === 'AREA_RESIDENTS') {
      const area = await prisma.parkingArea.findUnique({ where: { id: input.areaId! } });
      if (!area) throw notFound('Bãi xe');
      const tickets = await prisma.parkingTicket.findMany({
        where: {
          areaId: area.id,
          status: { in: ['ACTIVE', 'PENDING'] },
          endDate: { gt: now },
          vehicle: { resident: { status: 'ACTIVE', user: { status: 'ACTIVE' } } },
        },
        select: { vehicle: { select: { resident: { select: { id: true, userId: true } } } } },
      });
      for (const t of tickets) {
        const r = t.vehicle.resident;
        recipients.set(r.userId, { userId: r.userId, residentId: r.id });
      }
    } else if (input.audience === 'EXPIRING_RESIDENTS') {
      const tickets = await prisma.parkingTicket.findMany({
        where: {
          status: { in: ['ACTIVE', 'PENDING'] },
          startDate: { lte: now },
          endDate: { gt: now, lte: soon },
          vehicle: { resident: { status: 'ACTIVE', user: { status: 'ACTIVE' } } },
        },
        select: { vehicle: { select: { resident: { select: { id: true, userId: true } } } } },
      });
      for (const t of tickets) {
        const r = t.vehicle.resident;
        recipients.set(r.userId, { userId: r.userId, residentId: r.id });
      }
    } else if (input.audience === 'ALL_GUARDS') {
      const guards = await prisma.user.findMany({
        where: { role: 'GUARD', status: 'ACTIVE' },
        select: { id: true },
      });
      for (const g of guards) recipients.set(g.id, { userId: g.id });
    } else if (input.audience === 'RESIDENT') {
      const r = await prisma.resident.findUnique({
        where: { id: input.residentId! },
        include: { user: { select: { id: true, status: true } } },
      });
      if (!r) throw notFound('Cư dân');
      if (r.status !== 'ACTIVE' || r.user.status !== 'ACTIVE') {
        throw new AppError(409, 'RESIDENT_INACTIVE', 'Cư dân hoặc tài khoản đã ngừng hoạt động');
      }
      recipients.set(r.userId, { userId: r.userId, residentId: r.id });
    }

    const targets = [...recipients.values()];
    if (!targets.length) {
      throw new AppError(409, 'NO_RECIPIENTS', 'Không có người nhận hoạt động phù hợp với nhóm đối tượng đã chọn');
    }

    await prisma.$transaction(async (tx) => {
      await tx.notification.createMany({
        data: targets.map((t) => ({
          userId: t.userId,
          residentId: t.residentId ?? null,
          type: input.type,
          title: input.title,
          message: input.message,
        })),
      });
      await auditService.record(
        actor,
        {
          action: 'NOTIFICATION_BROADCAST',
          entity: 'Notification',
          entityId: input.audience,
          reason: input.title,
          metadata: {
            audience: input.audience,
            areaId: input.areaId ?? null,
            residentId: input.residentId ?? null,
            type: input.type,
            sentCount: targets.length,
          },
        },
        tx,
      );
    }, transactionOptions);

    return {
      audience: input.audience,
      title: input.title,
      sentCount: targets.length,
    };
  },
  list(userId: number) {
    return prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  },
  async unreadCount(userId: number) {
    const unreadCount = await prisma.notification.count({ where: { userId, readAt: null } });
    return { unreadCount };
  },
  read(userId: number, id: number) {
    return prisma.notification.updateMany({ where: { id, userId }, data: { readAt: new Date() } });
  },
  readAll(userId: number) {
    return prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } });
  },
};
