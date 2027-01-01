import { HttpStatus, Injectable } from '@nestjs/common';
import { I18nHttpException } from '../../common/i18n-http.exception';
import { Task, TaskEmployee } from '@prisma/client-workschd';
import { workschdPrisma as prisma } from '../../../config/prisma';
import { AuthUser } from '../decorators/user.decorator';
import { kstAgendaWindow, taskOverlapsRange } from '../utils/kst-agenda-window';
import { assertValidTaskPeriod } from '../utils/task-period';
import { NotificationService } from './NotificationService';
import { logWorkschdAudit } from '../utils/audit-logger';
import { canManageTask } from '../utils/task-access';
import { redactTaskEmployeeContacts, viewerCanManageTask } from '../utils/task-contact-privacy';

export type AgendaTask = Task & {
    shop: { id: number; name: string; address: string | null; district: string | null };
    team: { id: number; name: string };
    canManage: boolean;
    taskEmployees: Array<{
        id: number;
        accountId: number;
        status: string;
        appliedAt: Date | null;
        joinedAt: Date | null;
        leftAt: Date | null;
        account: { username: string; phone: string | null };
    }>;
};

@Injectable()
export class TaskService {
    private notificationService: NotificationService;

    constructor() {
        this.notificationService = new NotificationService();
    }

    /**
     * 장례식 생성 (알림 발송 포함)
     */
    async createTask(data: any, createdByAccountId: number): Promise<Task> {
        const startDateTime = new Date(data.startDateTime);
        const endDateTime = new Date(data.endDateTime);
        assertValidTaskPeriod(startDateTime, endDateTime);

        const task = await prisma.$transaction(async (tx) => {
            const newTask = await tx.task.create({
                data: {
                    title: data.title,
                    description: data.description,
                    workerCount: data.workerCount,
                    currentWorkerCount: 0,
                    startDateTime,
                    endDateTime,
                    status: data.status || 'OPEN',
                    teamId: data.teamId,
                    shopId: data.shopId,
                    createdBy: createdByAccountId
                }
            });

            return newTask;
        });

        logWorkschdAudit({
            action: 'TASK_CREATED',
            entity: 'TASK',
            entityId: task.id,
            actorId: createdByAccountId,
            metadata: { teamId: task.teamId, shopId: task.shopId, workerCount: task.workerCount },
        });

        // 비동기로 알림 발송
        setImmediate(async () => {
            try {
                await this.notificationService.sendTaskCreatedNotification(task.id);
            } catch (error) {
                console.error('[TaskService] Failed to send task created notification:', error);
            }
        });

        return task;
    }

    /**
     * 다중 장례식 생성
     */
    async createTasks(dataList: any[], createdByAccountId: number): Promise<Task[]> {
        const tasks: Task[] = [];
        await prisma.$transaction(async (tx: any) => {
            for (const data of dataList) {
                const startDateTime = new Date(data.startDateTime);
                const endDateTime = new Date(data.endDateTime);
                assertValidTaskPeriod(startDateTime, endDateTime);
                const task = await tx.task.create({
                    data: {
                        title: data.title,
                        description: data.description,
                        workerCount: data.workerCount,
                        currentWorkerCount: 0,
                        startDateTime,
                        endDateTime,
                        status: data.status || 'OPEN',
                        teamId: data.teamId,
                        shopId: data.shopId,
                        createdBy: createdByAccountId
                    }
                });
                tasks.push(task);
            }
        });

        // 각 Task에 대해 알림 발송
        for (const task of tasks) {
            setImmediate(async () => {
                try {
                    await this.notificationService.sendTaskCreatedNotification(task.id);
                } catch (error) {
                    console.error('[TaskService] Failed to send task created notification:', error);
                }
            });
        }

        return tasks;
    }

    /**
     * 장례식 상세 조회 (관계 포함)
     */
    async getTaskById(id: number, user?: AuthUser) {
        const task = await prisma.task.findUnique({
            where: { id },
            include: {
                shop: true,
                team: { include: { teamMembers: true } },
                taskEmployees: {
                    include: {
                        account: {
                            select: {
                                accountId: true,
                                username: true,
                                email: true,
                                phone: true
                            }
                        }
                    }
                }
            }
        });
        if (!task || !user) {
            return task;
        }
        const { teamMembers: _members, ...team } = task.team;
        return {
            ...task,
            team,
            taskEmployees: redactTaskEmployeeContacts(
                task.taskEmployees,
                user.accountId,
                viewerCanManageTask(user, task),
            ),
        };
    }

    /**
     * 장례식 목록 조회 (페이지네이션 및 필터링)
     */
    async getAllTasks(params?: {
        page?: number;
        size?: number;
        region?: string;
        status?: string;
        search?: string;
        sort?: string;
        startDate?: Date;
        endDate?: Date;
    }): Promise<{ content: Task[]; totalElements: number; totalPages: number }> {
        const page = params?.page || 0;
        const size = Math.max(params?.size || 10, 1); // Ensure size is at least 1

        const where: any = {};

        if (params?.region) {
            where.team = { region: params.region };
        }

        if (params?.status) {
            where.status = params.status;
        }

        if (params?.search?.trim()) {
            const q = params.search.trim();
            where.OR = [
                { title: { contains: q } },
                { description: { contains: q } },
                { shop: { name: { contains: q } } },
            ];
        }

        if (params?.startDate || params?.endDate) {
            const overlap: Record<string, unknown>[] = [];
            if (params.endDate) {
                overlap.push({ startDateTime: { lte: params.endDate } });
            }
            if (params.startDate) {
                overlap.push({ endDateTime: { gte: params.startDate } });
            }
            if (overlap.length) {
                where.AND = [...(where.AND ?? []), ...overlap];
            }
        }

        const orderBy: any = params?.sort === 'start_asc'
            ? { startDateTime: 'asc' }
            : { createdAt: 'desc' };

        const [tasks, total] = await Promise.all([
            prisma.task.findMany({
                where,
                include: {
                    shop: true,
                    team: true,
                    taskEmployees: {
                        where: { status: 'PENDING' },
                        include: {
                            account: {
                                select: {
                                    accountId: true,
                                    username: true,
                                    email: true,
                                },
                            },
                        },
                        orderBy: { appliedAt: 'asc' },
                    },
                },
                skip: page * size,
                take: size,
                orderBy
            }),
            prisma.task.count({ where })
        ]);

        return {
            content: tasks,
            totalElements: total,
            totalPages: Math.ceil(total / size)
        };
    }

    /**
     * 장례식 수정
     */
    async updateTask(id: number, data: any): Promise<Task> {
        const before = await prisma.task.findUnique({
            where: { id },
            include: { shop: true, team: true },
        });
        if (!before) {
            throw new I18nHttpException('workschd.task.funeralNotFound', HttpStatus.NOT_FOUND);
        }

        const mergedStart =
            data.startDateTime != null ? new Date(data.startDateTime) : before.startDateTime;
        const mergedEnd = data.endDateTime != null ? new Date(data.endDateTime) : before.endDateTime;
        if (data.startDateTime != null || data.endDateTime != null) {
            assertValidTaskPeriod(mergedStart, mergedEnd);
        }

        const updated = await prisma.task.update({
            where: { id },
            data: {
                title: data.title,
                description: data.description,
                workerCount: data.workerCount,
                startDateTime: data.startDateTime != null ? mergedStart : undefined,
                endDateTime: data.endDateTime != null ? mergedEnd : undefined,
                status: data.status,
                shopId: data.shopId,
            },
            include: {
                shop: true,
                team: true,
            },
        });

        const cancelled = data.status === 'CANCELLED' && before.status !== 'CANCELLED';
        const startChanged =
            data.startDateTime != null && mergedStart.getTime() !== before.startDateTime.getTime();
        const endChanged =
            data.endDateTime != null && mergedEnd.getTime() !== before.endDateTime.getTime();
        const shopChanged = data.shopId != null && data.shopId !== before.shopId;

        if (cancelled) {
            setImmediate(async () => {
                try {
                    await this.notificationService.sendTaskCancelledNotification(id);
                } catch (error) {
                    console.error('[TaskService] Failed to send task cancelled notification:', error);
                }
            });
        } else if (startChanged || endChanged || shopChanged) {
            setImmediate(async () => {
                try {
                    await this.notificationService.sendTaskUpdatedNotification(id);
                } catch (error) {
                    console.error('[TaskService] Failed to send task updated notification:', error);
                }
            });
        }

        return updated;
    }

    async getAgenda(user: AuthUser): Promise<{ tasks: AgendaTask[] }> {
        const isAdmin = user.roles.includes('ADMIN') || user.roles.includes('SUPER_ADMIN');
        const accountId = user.accountId;
        if (!accountId && !isAdmin) {
            return { tasks: [] };
        }

        const { windowStart, windowEnd, todayStart } = kstAgendaWindow();

        let leaderTeamIds: number[] = [];
        if (accountId) {
            const leaders = await prisma.teamMember.findMany({
                where: { accountId, role: 'LEADER' },
                select: { teamId: true },
            });
            leaderTeamIds = leaders.map((row) => row.teamId);
        }

        const candidateWhere: Record<string, unknown> = {
            status: { not: 'CANCELLED' },
            endDateTime: { gte: todayStart },
        };
        if (!isAdmin) {
            const or: Record<string, unknown>[] = [];
            if (leaderTeamIds.length) {
                or.push({ teamId: { in: leaderTeamIds } });
            }
            if (accountId) {
                or.push({ createdBy: accountId });
                or.push({
                    taskEmployees: {
                        some: { accountId, status: { in: ['PENDING', 'APPROVED'] } },
                    },
                });
            }
            if (!or.length) {
                return { tasks: [] };
            }
            candidateWhere.OR = or;
        }

        const rows = await prisma.task.findMany({
            where: candidateWhere,
            include: {
                shop: true,
                team: true,
                taskEmployees: {
                    include: {
                        account: { select: { username: true, phone: true } },
                    },
                },
            },
            orderBy: { startDateTime: 'asc' },
        });

        const tasks: AgendaTask[] = [];
        for (const task of rows) {
            const canManage =
                isAdmin ||
                (accountId != null && task.createdBy === accountId) ||
                (accountId != null && leaderTeamIds.includes(task.teamId));

            const overlapsWindow = taskOverlapsRange(
                task.startDateTime,
                task.endDateTime,
                windowStart,
                windowEnd,
            );
            const hasPending = task.taskEmployees.some((te) => te.status === 'PENDING');
            const endsTodayOrLater = task.endDateTime.getTime() >= todayStart.getTime();
            if (!overlapsWindow && !(canManage && endsTodayOrLater && hasPending)) {
                continue;
            }

            if (!isAdmin && accountId != null && !canManage) {
                const participant = task.taskEmployees.some(
                    (te) =>
                        te.accountId === accountId &&
                        (te.status === 'PENDING' || te.status === 'APPROVED'),
                );
                if (!participant) {
                    continue;
                }
            }

            let employees = task.taskEmployees;
            if (!canManage && accountId != null) {
                employees = task.taskEmployees.filter((te) => te.accountId === accountId);
            }

            tasks.push({
                ...task,
                shop: {
                    id: task.shop.id,
                    name: task.shop.name,
                    address: task.shop.address,
                    district: task.shop.district,
                },
                team: { id: task.team.id, name: task.team.name },
                canManage,
                taskEmployees: employees.map((te) => ({
                    id: te.id,
                    accountId: te.accountId,
                    status: te.status,
                    appliedAt: te.appliedAt,
                    joinedAt: te.joinedAt,
                    leftAt: te.leftAt,
                    account: { username: te.account.username, phone: te.account.phone },
                })),
            });
        }

        return { tasks };
    }

    /**
     * 장례식 삭제 (관련 참여자·알림·빈소 링크 정리)
     */
    async deleteTask(id: number, actorId?: number): Promise<void> {
        const existing = await prisma.task.findUnique({ where: { id } });
        if (!existing) {
            throw new I18nHttpException('workschd.task.funeralNotFound', HttpStatus.NOT_FOUND);
        }

        await prisma.$transaction(async (tx) => {
            await tx.funeralEvent.updateMany({
                where: { taskId: id },
                data: { taskId: null },
            });
            await tx.notification.updateMany({
                where: { taskId: id },
                data: { taskId: null },
            });
            await tx.taskEmployee.deleteMany({
                where: { taskId: id },
            });
            await tx.task.delete({
                where: { id },
            });
        });

        logWorkschdAudit({
            action: 'TASK_DELETED',
            entity: 'TASK',
            entityId: id,
            actorId,
            metadata: { title: existing.title, teamId: existing.teamId },
        });
    }

    /**
     * 참여 신청
     */
    async createJoinRequest(taskId: number, accountId: number): Promise<TaskEmployee> {
        const existing = await prisma.taskEmployee.findFirst({
            where: { taskId, accountId }
        });

        if (existing) {
            throw new I18nHttpException('workschd.task.alreadyApplied', HttpStatus.CONFLICT);
        }

        const task = await prisma.task.findUnique({
            where: { id: taskId }
        });

        if (!task) {
            throw new I18nHttpException('workschd.task.funeralNotFound', HttpStatus.NOT_FOUND);
        }

        if (!['OPEN', 'SCHEDULED', 'IN_PROGRESS'].includes(task.status)) {
            throw new I18nHttpException('workschd.task.funeralClosed', HttpStatus.BAD_REQUEST);
        }

        if (task.currentWorkerCount >= task.workerCount) {
            throw new I18nHttpException('workschd.task.capacityFull', HttpStatus.BAD_REQUEST);
        }

        const taskEmployee = await prisma.taskEmployee.create({
            data: {
                taskId,
                accountId,
                status: 'PENDING',
                appliedAt: new Date()
            }
        });

        // 팀장에게 알림
        setImmediate(async () => {
            try {
                await this.notificationService.sendJoinRequestNotification(taskId, accountId);
            } catch (error) {
                console.error('[TaskService] Failed to send join request notification:', error);
            }
        });

        return taskEmployee;
    }

    /**
     * 참여 신청 승인 (인원 마감 체크 포함)
     */
    async approveJoinRequest(requestId: number, user: AuthUser): Promise<TaskEmployee> {
        const pendingPreview = await prisma.taskEmployee.findUnique({ where: { id: requestId } });
        if (!pendingPreview) {
            throw new I18nHttpException('workschd.task.joinNotFound', HttpStatus.NOT_FOUND);
        }
        const taskForAccess = await prisma.task.findUnique({
            where: { id: pendingPreview.taskId },
            include: { team: { include: { teamMembers: true } } },
        });
        if (!taskForAccess) {
            throw new I18nHttpException('workschd.task.funeralNotFound', HttpStatus.NOT_FOUND);
        }
        if (!canManageTask(user, taskForAccess, taskForAccess.team.teamMembers)) {
            throw new I18nHttpException('workschd.task.forbidden', HttpStatus.FORBIDDEN);
        }

        return await prisma.$transaction(async (tx) => {
            const pending = await tx.taskEmployee.findUnique({
                where: { id: requestId },
            });

            if (!pending || pending.status !== 'PENDING') {
                throw new I18nHttpException('workschd.task.approvePendingOnly', HttpStatus.BAD_REQUEST);
            }

            const task = await tx.task.findUnique({
                where: { id: pending.taskId },
            });

            if (!task) {
                throw new I18nHttpException('workschd.task.funeralNotFound', HttpStatus.NOT_FOUND);
            }

            const approvedCount = await tx.taskEmployee.count({
                where: { taskId: pending.taskId, status: 'APPROVED' },
            });

            if (approvedCount >= task.workerCount) {
                throw new I18nHttpException('workschd.task.capacityFull', HttpStatus.BAD_REQUEST);
            }

            const taskEmployee = await tx.taskEmployee.update({
                where: { id: requestId },
                data: {
                    status: 'APPROVED',
                    approvedAt: new Date()
                }
            });

            const updatedTask = await tx.task.update({
                where: { id: taskEmployee.taskId },
                data: {
                    currentWorkerCount: { increment: 1 }
                }
            });

            // 승인 알림
            setImmediate(async () => {
                try {
                    await this.notificationService.sendJoinApprovedNotification(
                        taskEmployee.accountId,
                        task.id
                    );
                } catch (error) {
                    console.error('[TaskService] Failed to send join approved notification:', error);
                }
            });

            // 인원 마감 체크
            if (updatedTask.currentWorkerCount >= updatedTask.workerCount) {
                await tx.task.update({
                    where: { id: updatedTask.id },
                    data: { status: 'CLOSED' }
                });

                // 마감 알림
                setImmediate(async () => {
                    try {
                        await this.notificationService.sendTaskClosedNotification(updatedTask.id);
                    } catch (error) {
                        console.error('[TaskService] Failed to send task closed notification:', error);
                    }
                });
            }

            return taskEmployee;
        });
    }

    /**
     * 참여 신청 거절
     */
    async rejectJoinRequest(requestId: number, user: AuthUser): Promise<TaskEmployee> {
        const pending = await prisma.taskEmployee.findUnique({ where: { id: requestId } });
        if (!pending) {
            throw new I18nHttpException('workschd.task.joinNotFound', HttpStatus.NOT_FOUND);
        }
        if (pending.status !== 'PENDING') {
            throw new I18nHttpException('workschd.task.approvePendingOnly', HttpStatus.BAD_REQUEST);
        }
        const taskForAccess = await prisma.task.findUnique({
            where: { id: pending.taskId },
            include: { team: { include: { teamMembers: true } } },
        });
        if (!taskForAccess) {
            throw new I18nHttpException('workschd.task.funeralNotFound', HttpStatus.NOT_FOUND);
        }
        if (!canManageTask(user, taskForAccess, taskForAccess.team.teamMembers)) {
            throw new I18nHttpException('workschd.task.forbidden', HttpStatus.FORBIDDEN);
        }

        const taskEmployee = await prisma.taskEmployee.update({
            where: { id: requestId },
            data: { status: 'REJECTED' }
        });

        // 거절 알림
        setImmediate(async () => {
            try {
                await this.notificationService.sendJoinRejectedNotification(
                    taskEmployee.accountId,
                    taskEmployee.taskId
                );
            } catch (error) {
                console.error('[TaskService] Failed to send join rejected notification:', error);
            }
        });

        return taskEmployee;
    }

    /**
     * 참여 신청 취소 (본인만)
     */
    async cancelJoinRequest(requestId: number, accountId: number): Promise<void> {
        const taskEmployee = await prisma.taskEmployee.findUnique({
            where: { id: requestId }
        });

        if (!taskEmployee) {
            throw new I18nHttpException('workschd.task.joinNotFound', HttpStatus.NOT_FOUND);
        }

        if (taskEmployee.accountId !== accountId) {
            throw new I18nHttpException('workschd.task.forbidden', HttpStatus.FORBIDDEN);
        }

        if (taskEmployee.status !== 'PENDING') {
            throw new I18nHttpException('workschd.task.cancelPendingOnly', HttpStatus.BAD_REQUEST);
        }

        await prisma.taskEmployee.delete({
            where: { id: requestId }
        });
    }

    /**
     * 참여자 목록 조회
     */
    async getTaskEmployees(taskId: number, user?: AuthUser): Promise<TaskEmployee[]> {
        const task = await prisma.task.findUnique({
            where: { id: taskId },
            include: { team: { include: { teamMembers: true } } },
        });
        if (!task) {
            throw new I18nHttpException('workschd.task.funeralNotFound', HttpStatus.NOT_FOUND);
        }
        const rows = await prisma.taskEmployee.findMany({
            where: { taskId },
            include: {
                account: {
                    select: {
                        accountId: true,
                        username: true,
                        email: true,
                        phone: true
                    }
                }
            },
            orderBy: { appliedAt: 'asc' }
        });
        if (!user) {
            return rows;
        }
        const canManage = viewerCanManageTask(user, task);
        return redactTaskEmployeeContacts(rows, user.accountId, canManage);
    }

    /**
     * 체크인 (출근)
     */
    async checkIn(taskEmployeeId: number, accountId: number): Promise<TaskEmployee> {
        const result = await prisma.$transaction(async (tx) => {
            // Read with lock to prevent race condition
            const taskEmployee = await tx.taskEmployee.findUnique({
                where: { id: taskEmployeeId }
            });

            if (!taskEmployee) {
                throw new I18nHttpException('workschd.task.participationNotFound', HttpStatus.NOT_FOUND);
            }

            if (taskEmployee.accountId !== accountId) {
                throw new I18nHttpException('workschd.task.forbidden', HttpStatus.FORBIDDEN);
            }

            if (taskEmployee.status !== 'APPROVED') {
                throw new I18nHttpException('workschd.task.checkInApprovedOnly', HttpStatus.BAD_REQUEST);
            }

            if (taskEmployee.joinedAt) {
                throw new I18nHttpException('workschd.task.alreadyCheckedIn', HttpStatus.BAD_REQUEST);
            }

            // Update within transaction
            return await tx.taskEmployee.update({
                where: { id: taskEmployeeId },
                data: { joinedAt: new Date() }
            });
        });

        // 체크인 알림 전송 (트랜잭션 외부)
        setImmediate(async () => {
            try {
                await this.notificationService.sendCheckInNotification(result.taskId, accountId);
            } catch (error) {
                console.error('[TaskService] Failed to send check-in notification:', error);
            }
        });

        return result;
    }

    /**
     * 체크아웃 (퇴근)
     */
    async checkOut(taskEmployeeId: number, accountId: number): Promise<TaskEmployee> {
        const result = await prisma.$transaction(async (tx) => {
            // Read with lock to prevent race condition
            const taskEmployee = await tx.taskEmployee.findUnique({
                where: { id: taskEmployeeId }
            });

            if (!taskEmployee) {
                throw new I18nHttpException('workschd.task.participationNotFound', HttpStatus.NOT_FOUND);
            }

            if (taskEmployee.accountId !== accountId) {
                throw new I18nHttpException('workschd.task.forbidden', HttpStatus.FORBIDDEN);
            }

            if (taskEmployee.status !== 'APPROVED') {
                throw new I18nHttpException('workschd.task.checkOutApprovedOnly', HttpStatus.BAD_REQUEST);
            }

            if (!taskEmployee.joinedAt) {
                throw new I18nHttpException('workschd.task.checkInFirst', HttpStatus.BAD_REQUEST);
            }

            if (taskEmployee.leftAt) {
                throw new I18nHttpException('workschd.task.alreadyCheckedOut', HttpStatus.BAD_REQUEST);
            }

            // Update within transaction
            return await tx.taskEmployee.update({
                where: { id: taskEmployeeId },
                data: { leftAt: new Date() }
            });
        });

        // 체크아웃 알림 전송 (트랜잭션 외부)
        setImmediate(async () => {
            try {
                await this.notificationService.sendCheckOutNotification(result.taskId, accountId);
            } catch (error) {
                console.error('[TaskService] Failed to send check-out notification:', error);
            }
        });

        return result;
    }

    /**
     * 팀장/관리자가 장례식 완료 처리
     */
    async completeTask(taskId: number, accountId: number, userRoles: string[]): Promise<Task> {
        const task = await prisma.task.findUnique({
            where: { id: taskId },
            include: {
                team: {
                    include: {
                        teamMembers: true,
                    },
                },
            },
        });

        if (!task) {
            throw new I18nHttpException('workschd.task.funeralNotFound', HttpStatus.NOT_FOUND);
        }

        if (!canManageTask({ accountId, email: '', roles: userRoles }, task, task.team.teamMembers)) {
            throw new I18nHttpException('workschd.task.completeLeadersOnly', HttpStatus.FORBIDDEN);
        }

        return prisma.task.update({
            where: { id: taskId },
            data: { status: 'COMPLETED' },
            include: {
                shop: true,
                team: true,
            },
        });
    }

    async assignEmployee(taskId: number, accountId: number, actorAccountId: number, userRoles: string[]): Promise<TaskEmployee> {
        const taskAccess = await prisma.task.findUnique({
            where: { id: taskId },
            include: { team: { include: { teamMembers: true } } },
        });
        if (!taskAccess) {
            throw new I18nHttpException('workschd.task.funeralNotFound', HttpStatus.NOT_FOUND);
        }
        if (!canManageTask({ accountId: actorAccountId, email: '', roles: userRoles }, taskAccess, taskAccess.team.teamMembers)) {
            throw new I18nHttpException('workschd.task.forbidden', HttpStatus.FORBIDDEN);
        }

        return prisma.$transaction(async (tx) => {
            const task = await tx.task.findUnique({ where: { id: taskId } });
            if (!task) {
                throw new I18nHttpException('workschd.task.funeralNotFound', HttpStatus.NOT_FOUND);
            }
            if (['COMPLETED', 'CANCELLED', 'CLOSED'].includes(task.status) || task.currentWorkerCount >= task.workerCount) {
                throw new I18nHttpException('workschd.task.capacityFull', HttpStatus.BAD_REQUEST);
            }

            const member = await tx.teamMember.findFirst({
                where: { teamId: task.teamId, accountId },
            });
            if (!member) {
                throw new I18nHttpException('workschd.task.forbidden', HttpStatus.FORBIDDEN);
            }

            const existing = await tx.taskEmployee.findFirst({ where: { taskId, accountId } });
            if (existing?.status === 'APPROVED') {
                throw new I18nHttpException('workschd.task.alreadyApplied', HttpStatus.CONFLICT);
            }

            const approvedCount = await tx.taskEmployee.count({
                where: { taskId, status: 'APPROVED' },
            });
            if (approvedCount >= task.workerCount) {
                throw new I18nHttpException('workschd.task.capacityFull', HttpStatus.BAD_REQUEST);
            }

            const taskEmployee = existing
                ? await tx.taskEmployee.update({
                    where: { id: existing.id },
                    data: { status: 'APPROVED', approvedAt: new Date() },
                })
                : await tx.taskEmployee.create({
                    data: { taskId, accountId, status: 'APPROVED', appliedAt: new Date(), approvedAt: new Date() },
                });

            const updatedTask = await tx.task.update({
                where: { id: taskId },
                data: { currentWorkerCount: { increment: 1 } },
            });

            setImmediate(async () => {
                try {
                    await this.notificationService.sendJoinApprovedNotification(accountId, taskId);
                } catch (error) {
                    console.error('[TaskService] Failed to send assign notification:', error);
                }
            });

            if (updatedTask.currentWorkerCount >= updatedTask.workerCount) {
                await tx.task.update({ where: { id: taskId }, data: { status: 'CLOSED' } });
                setImmediate(async () => {
                    try {
                        await this.notificationService.sendTaskClosedNotification(taskId);
                    } catch (error) {
                        console.error('[TaskService] Failed to send task closed notification:', error);
                    }
                });
            }

            return taskEmployee;
        });
    }
}
