import { HttpStatus, Injectable } from '@nestjs/common';
import { I18nHttpException } from '../../common/i18n-http.exception';
import { workschdPrisma as prisma } from '../../../config/prisma';
import { AuthUser, WorkschdAuthUser } from '../decorators/user.decorator';
import { formatKstYmd, kstWeekWindow, parseKstWeekParam } from '../utils/kst-agenda-window';
import {
  calculateDailyOvertimePay,
  DEFAULT_OVERTIME_ROUNDING_MODE,
  isOvertimeRoundingMode,
  normalizeOvertimeRoundingMode,
  type OvertimeRoundingMode,
} from '../utils/settlement-pay';

export type { OvertimeRoundingMode };

export type SettlementRow = {
  taskEmployeeId: number;
  accountId: number;
  name: string;
  isLeader: boolean;
  teamId: number;
  teamName: string;
  taskId: number;
  taskTitle: string;
  shopName: string;
  startDateTime: string;
  endDateTime: string;
  joinedAt: string | null;
  leftAt: string | null;
  minutes: number | null;
  overtimeMinutes: number | null;
  billableOvertimeMinutes: number | null;
  dailyRate: number | null;
  overtimeHourlyRate: number | null;
  overtimeRoundingMode: OvertimeRoundingMode;
  baseAmount: number | null;
  overtimeAmount: number | null;
  hourlyRate: number | null;
  amount: number | null;
  canEditTime: boolean;
};

type PayConfig = {
  dailyRate: number | null;
  overtimeHourlyRate: number | null;
  overtimeRoundingMode: OvertimeRoundingMode;
  hourlyRate: number | null;
};

export interface UpdatePayRatesBody {
  taskEmployeeIds: number[];
  dailyRate: number;
  overtimeHourlyRate?: number;
  overtimeRoundingMode?: OvertimeRoundingMode;
}

@Injectable()
export class SettlementService {
  async getWeeklySettlement(user: AuthUser, weekParam?: string) {
    const parsed = parseKstWeekParam(weekParam);
    if (parsed === null) {
      throw new I18nHttpException('workschd.settlement.invalidWeek', HttpStatus.BAD_REQUEST);
    }
    const anchor = parsed ?? new Date();
    const { weekStart, weekEnd } = kstWeekWindow(anchor);
    const weekEndSunday = new Date(weekStart.getTime() + 6 * 86_400_000);
    const now = new Date();

    const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
    const canEditPay = isAdmin;

    const visibleTeamIds: number[] = [];
    const managerTeamIds = new Set<number>();

    if (!isAdmin) {
      if (user.accountId == null) {
        return {
          weekStart: formatKstYmd(weekStart),
          weekEnd: formatKstYmd(weekEndSunday),
          canEditPay: false,
          rows: [] as SettlementRow[],
        };
      }
      const memberships = await prisma.teamMember.findMany({
        where: { accountId: user.accountId },
        select: { teamId: true, role: true },
      });
      const isManager = user.roles.includes('MANAGER');
      for (const m of memberships) {
        if (isManager) managerTeamIds.add(m.teamId);
        if (isManager || m.role === 'LEADER') visibleTeamIds.push(m.teamId);
      }
    }

    const timeOr: object[] = [
      { joinedAt: { gte: weekStart, lt: weekEnd } },
      {
        joinedAt: null,
        task: { startDateTime: { gte: weekStart, lt: weekEnd, lte: now } },
      },
    ];

    const scopeWhere: object = isAdmin
      ? {}
      : {
          OR: [
            { accountId: user.accountId },
            ...(visibleTeamIds.length ? [{ task: { teamId: { in: visibleTeamIds } } }] : []),
          ],
        };

    const rows = await prisma.taskEmployee.findMany({
      where: {
        status: 'APPROVED',
        task: { status: { not: 'CANCELLED' } },
        AND: [{ OR: timeOr }, scopeWhere],
      },
      select: {
        id: true,
        accountId: true,
        joinedAt: true,
        leftAt: true,
        task: {
          select: {
            id: true,
            title: true,
            startDateTime: true,
            endDateTime: true,
            teamId: true,
            team: { select: { id: true, name: true } },
            shop: { select: { name: true } },
          },
        },
        account: { select: { accountId: true, username: true } },
      },
    });

    const teamIds = [...new Set(rows.map((r) => r.task.teamId))];
    const leaderPairs = teamIds.length
      ? await prisma.teamMember.findMany({
          where: { teamId: { in: teamIds }, role: 'LEADER' },
          select: { teamId: true, accountId: true },
        })
      : [];
    const leaderKey = new Set(leaderPairs.map((p) => `${p.teamId}:${p.accountId}`));

    const ids = rows.map((r) => r.id);
    const payById = await this.loadPayConfigs(ids);

    const settlementRows: SettlementRow[] = rows.map((row) => {
      const joined = row.joinedAt;
      const left = row.leftAt;
      const pay = payById.get(row.id);
      const dailyRate = pay?.dailyRate ?? null;
      const overtimeHourlyRate = pay?.overtimeHourlyRate ?? null;
      const overtimeRoundingMode = pay?.overtimeRoundingMode ?? DEFAULT_OVERTIME_ROUNDING_MODE;
      const hourlyRate = pay?.overtimeHourlyRate ?? pay?.hourlyRate ?? null;

      const calc = calculateDailyOvertimePay({
        joinedAt: joined,
        leftAt: left,
        scheduledEndAt: row.task.endDateTime,
        dailyRate,
        overtimeHourlyRate,
        overtimeRoundingMode,
      });

      const isLeader = leaderKey.has(`${row.task.teamId}:${row.accountId}`);
      const canEditTime = isAdmin || managerTeamIds.has(row.task.teamId);

      return {
        taskEmployeeId: row.id,
        accountId: row.accountId,
        name: row.account.username,
        isLeader,
        teamId: row.task.teamId,
        teamName: row.task.team.name,
        taskId: row.task.id,
        taskTitle: row.task.title,
        shopName: row.task.shop.name,
        startDateTime: row.task.startDateTime.toISOString(),
        endDateTime: row.task.endDateTime.toISOString(),
        joinedAt: joined ? joined.toISOString() : null,
        leftAt: left ? left.toISOString() : null,
        minutes: calc.minutes,
        overtimeMinutes: calc.overtimeMinutes,
        billableOvertimeMinutes: calc.billableOvertimeMinutes,
        dailyRate,
        overtimeHourlyRate,
        overtimeRoundingMode,
        baseAmount: calc.baseAmount,
        overtimeAmount: calc.overtimeAmount,
        hourlyRate,
        amount: calc.amount,
        canEditTime,
      };
    });

    settlementRows.sort((a, b) => {
      const aT = new Date(a.joinedAt ?? a.startDateTime).getTime();
      const bT = new Date(b.joinedAt ?? b.startDateTime).getTime();
      if (aT !== bT) return aT - bT;
      if (a.taskId !== b.taskId) return a.taskId - b.taskId;
      if (a.isLeader !== b.isLeader) return a.isLeader ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    return {
      weekStart: formatKstYmd(weekStart),
      weekEnd: formatKstYmd(weekEndSunday),
      canEditPay,
      rows: settlementRows,
    };
  }

  private async loadPayConfigs(taskEmployeeIds: number[]): Promise<Map<number, PayConfig>> {
    const map = new Map<number, PayConfig>();
    if (taskEmployeeIds.length === 0) return map;
    try {
      const pays = await prisma.taskEmployeePay.findMany({
        where: { taskEmployeeId: { in: taskEmployeeIds } },
        select: {
          taskEmployeeId: true,
          hourlyRate: true,
          dailyRate: true,
          overtimeHourlyRate: true,
          overtimeRoundingMode: true,
        },
      });
      for (const p of pays) {
        map.set(p.taskEmployeeId, {
          dailyRate: p.dailyRate ?? null,
          overtimeHourlyRate: p.overtimeHourlyRate ?? null,
          overtimeRoundingMode: normalizeOvertimeRoundingMode(p.overtimeRoundingMode),
          hourlyRate: p.hourlyRate ?? null,
        });
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'P2021' || code === 'P2022') {
        // local stack may not have V18/V21 applied yet
        return map;
      }
      throw err;
    }
    return map;
  }

  async updateAttendanceTime(
    taskEmployeeId: number,
    user: WorkschdAuthUser,
    body: { joinedAt: string; leftAt: string | null },
  ) {
    const joinedAt = new Date(body.joinedAt);
    const leftAt = body.leftAt != null ? new Date(body.leftAt) : null;
    const now = new Date();

    if (
      !body.joinedAt ||
      Number.isNaN(joinedAt.getTime()) ||
      (body.leftAt != null && leftAt && Number.isNaN(leftAt.getTime()))
    ) {
      throw new I18nHttpException('workschd.settlement.invalidTime', HttpStatus.BAD_REQUEST);
    }
    if (joinedAt.getTime() > now.getTime() || (leftAt && leftAt.getTime() > now.getTime())) {
      throw new I18nHttpException('workschd.settlement.futureTime', HttpStatus.BAD_REQUEST);
    }
    if (leftAt && leftAt.getTime() <= joinedAt.getTime()) {
      throw new I18nHttpException('workschd.settlement.leftBeforeJoin', HttpStatus.BAD_REQUEST);
    }

    const row = await prisma.taskEmployee.findUnique({
      where: { id: taskEmployeeId },
      include: { task: { select: { status: true, teamId: true, endDateTime: true } } },
    });
    if (!row) {
      throw new I18nHttpException('workschd.settlement.rowNotFound', HttpStatus.NOT_FOUND);
    }
    if (row.status !== 'APPROVED' || row.task.status === 'CANCELLED') {
      throw new I18nHttpException('workschd.settlement.notEditable', HttpStatus.BAD_REQUEST);
    }

    await this.assertCanEditTime(user, row.task.teamId);

    const updated = await prisma.taskEmployee.update({
      where: { id: taskEmployeeId },
      data: { joinedAt, leftAt },
      select: { id: true, joinedAt: true, leftAt: true },
    });

    const payMap = await this.loadPayConfigs([taskEmployeeId]);
    const pay = payMap.get(taskEmployeeId);
    const calc = calculateDailyOvertimePay({
      joinedAt: updated.joinedAt,
      leftAt: updated.leftAt,
      scheduledEndAt: row.task.endDateTime,
      dailyRate: pay?.dailyRate ?? null,
      overtimeHourlyRate: pay?.overtimeHourlyRate ?? null,
      overtimeRoundingMode: pay?.overtimeRoundingMode ?? DEFAULT_OVERTIME_ROUNDING_MODE,
    });

    return {
      taskEmployeeId: updated.id,
      joinedAt: updated.joinedAt!.toISOString(),
      leftAt: updated.leftAt ? updated.leftAt.toISOString() : null,
      ...calc,
    };
  }

  async updatePayRates(user: WorkschdAuthUser, body: UpdatePayRatesBody) {
    const { dailyRate } = body;
    const overtimeHourlyRate = body.overtimeHourlyRate ?? 0;
    const overtimeRoundingMode = body.overtimeRoundingMode ?? DEFAULT_OVERTIME_ROUNDING_MODE;
    const ids = Array.isArray(body.taskEmployeeIds) ? [...new Set(body.taskEmployeeIds)] : [];

    if (
      !Number.isInteger(dailyRate) ||
      dailyRate < 0 ||
      dailyRate > 10_000_000 ||
      !Number.isInteger(overtimeHourlyRate) ||
      overtimeHourlyRate < 0 ||
      overtimeHourlyRate > 1_000_000 ||
      !isOvertimeRoundingMode(overtimeRoundingMode) ||
      ids.length < 1 ||
      ids.length > 500 ||
      ids.some((id) => !Number.isInteger(id) || id <= 0)
    ) {
      throw new I18nHttpException('workschd.settlement.invalidPay', HttpStatus.BAD_REQUEST);
    }

    const rows = await prisma.taskEmployee.findMany({
      where: { id: { in: ids } },
      select: { id: true, status: true },
    });
    if (rows.length !== ids.length || rows.some((r) => r.status !== 'APPROVED')) {
      throw new I18nHttpException('workschd.settlement.invalidPay', HttpStatus.BAD_REQUEST);
    }

    const now = new Date();
    await prisma.$transaction(
      ids.map((taskEmployeeId) =>
        prisma.taskEmployeePay.upsert({
          where: { taskEmployeeId },
          create: {
            taskEmployeeId,
            hourlyRate: overtimeHourlyRate,
            dailyRate,
            overtimeHourlyRate,
            overtimeRoundingMode,
            updatedBy: user.accountId,
            updatedAt: now,
          },
          update: {
            hourlyRate: overtimeHourlyRate,
            dailyRate,
            overtimeHourlyRate,
            overtimeRoundingMode,
            updatedBy: user.accountId,
            updatedAt: now,
          },
        }),
      ),
    );

    return { updated: ids.length };
  }

  async assertCanEditTime(user: WorkschdAuthUser, teamId: number): Promise<void> {
    if (user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN')) return;
    if (!user.roles.includes('MANAGER')) {
      throw new I18nHttpException('workschd.task.forbidden', HttpStatus.FORBIDDEN);
    }
    const member = await prisma.teamMember.findFirst({
      where: { teamId, accountId: user.accountId },
    });
    if (!member) {
      throw new I18nHttpException('workschd.task.forbidden', HttpStatus.FORBIDDEN);
    }
  }
}
