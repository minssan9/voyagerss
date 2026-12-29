import { Injectable } from '@nestjs/common';
import { workschdPrisma as prisma } from '../../../config/prisma';
import { SolapiProvider } from './notification/SolapiProvider';
import { EmailProvider } from './notification/EmailProvider';
import { webSocketService } from './WebSocketService';
import { configService } from '../../../config/config-service';
import { sendWorkAlert } from '../../notify/senders/work-alert-sender';
import {
  workschdTaskNotifyAbsoluteUrl,
  workschdTaskNotifyPath,
} from '../utils/workschd-task-notify-url';

export enum NotificationType {
  TASK_CREATED = 'TASK_CREATED',
  JOIN_REQUEST = 'JOIN_REQUEST',
  JOIN_APPROVED = 'JOIN_APPROVED',
  JOIN_REJECTED = 'JOIN_REJECTED',
  TASK_CLOSED = 'TASK_CLOSED',
  TASK_UPDATED = 'TASK_UPDATED',
  TASK_CANCELLED = 'TASK_CANCELLED',
  CHECKED_IN = 'CHECKED_IN',
  CHECKED_OUT = 'CHECKED_OUT'
}

export enum NotificationChannel {
  EMAIL = 'EMAIL',
  KAKAO = 'KAKAO',
  SMS = 'SMS'
}

/**
 * 알림 서비스
 * - 장례식 등록/변경/취소 알림
 * - 참여 신청/승인/거절 알림
 * - 인원 마감 알림
 */
@Injectable()
export class NotificationService {
  private solapiProvider: SolapiProvider;
  private emailProvider: EmailProvider;

  constructor() {
    this.solapiProvider = new SolapiProvider();
    this.emailProvider = new EmailProvider();
  }

  /**
   * 장례식 등록 시 팀 도우미들에게 알림 발송
   */
  async sendTaskCreatedNotification(taskId: number): Promise<void> {
    try {
      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: {
          shop: true,
          team: {
            include: {
              teamMembers: {
                include: {
                  account: {
                    include: { accountRoles: true }
                  }
                }
              }
            }
          }
        }
      });

      if (!task) {
        console.error('Task not found:', taskId);
        return;
      }

      // 팀 내 도우미 필터링
      const recruitRoles = ['HELPER', 'USER', 'ROLE_USER', 'MEMBER', 'WORKER'];
      const helpers = task.team.teamMembers.filter(member =>
        member.account.accountRoles.some(role => recruitRoles.includes(role.roleType))
      );

      console.log(`Sending task created notifications to ${helpers.length} helpers`);

      // 각 도우미에게 알림 발송
      for (const helper of helpers) {
        await this.createAndSendNotification({
          accountId: helper.accountId,
          taskId: task.id,
          type: NotificationType.TASK_CREATED,
          account: helper.account,
          task
        });
      }
    } catch (error) {
      console.error('Failed to send task created notifications:', error);
    }
  }

  /**
   * 참여 신청 시 팀장에게 알림
   */
  async sendJoinRequestNotification(
    taskId: number,
    helperAccountId: number
  ): Promise<void> {
    try {
      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: { shop: true }
      });

      if (!task) {
        console.error('Task not found:', taskId);
        return;
      }

      const helper = await prisma.account.findUnique({
        where: { accountId: helperAccountId }
      });

      if (!helper) {
        console.error('Helper not found:', helperAccountId);
        return;
      }

      // 팀장 찾기
      const teamLeader = await prisma.teamMember.findFirst({
        where: {
          teamId: task.teamId,
          role: 'LEADER'
        },
        include: { account: true }
      });

      if (!teamLeader) {
        console.error('Team leader not found for team:', task.teamId);
        return;
      }

      await this.createAndSendNotification({
        accountId: teamLeader.accountId,
        taskId: task.id,
        type: NotificationType.JOIN_REQUEST,
        account: teamLeader.account,
        task,
        metadata: {
          helperName: helper.username,
          helperEmail: helper.email
        }
      });
    } catch (error) {
      console.error('Failed to send join request notification:', error);
    }
  }

  /**
   * 참여 승인 시 도우미에게 알림
   */
  async sendJoinApprovedNotification(
    accountId: number,
    taskId: number
  ): Promise<void> {
    try {
      const account = await prisma.account.findUnique({
        where: { accountId }
      });

      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: { shop: true }
      });

      if (!account || !task) {
        console.error('Account or task not found');
        return;
      }

      await this.createAndSendNotification({
        accountId,
        taskId,
        type: NotificationType.JOIN_APPROVED,
        account,
        task
      });
    } catch (error) {
      console.error('Failed to send join approved notification:', error);
    }
  }

  /**
   * 참여 거절 시 도우미에게 알림
   */
  async sendJoinRejectedNotification(
    accountId: number,
    taskId: number
  ): Promise<void> {
    try {
      const account = await prisma.account.findUnique({
        where: { accountId }
      });

      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: { shop: true }
      });

      if (!account || !task) {
        console.error('Account or task not found');
        return;
      }

      await this.createAndSendNotification({
        accountId,
        taskId,
        type: NotificationType.JOIN_REJECTED,
        account,
        task
      });
    } catch (error) {
      console.error('Failed to send join rejected notification:', error);
    }
  }

  async sendTaskUpdatedNotification(taskId: number): Promise<void> {
    await this.notifyTaskParticipants(taskId, NotificationType.TASK_UPDATED);
  }

  async sendTaskCancelledNotification(taskId: number): Promise<void> {
    await this.notifyTaskParticipants(taskId, NotificationType.TASK_CANCELLED);
  }

  private async notifyTaskParticipants(taskId: number, type: NotificationType): Promise<void> {
    try {
      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: { shop: true },
      });
      if (!task) return;

      const employees = await prisma.taskEmployee.findMany({
        where: { taskId, status: { in: ['PENDING', 'APPROVED'] } },
        include: { account: true },
      });

      for (const row of employees) {
        await this.createAndSendNotification({
          accountId: row.accountId,
          taskId,
          type,
          account: row.account,
          task,
        });
      }
    } catch (error) {
      console.error(`Failed to send ${type} notifications:`, error);
    }
  }

  /**
   * 인원 마감 시 팀 전체에 알림
   */
  async sendTaskClosedNotification(taskId: number): Promise<void> {
    try {
      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: {
          shop: true,
          team: {
            include: {
              teamMembers: {
                include: { account: true }
              }
            }
          }
        }
      });

      if (!task) {
        console.error('Task not found:', taskId);
        return;
      }

      const applicants = await prisma.taskEmployee.findMany({
        where: { taskId: task.id },
        include: { account: true },
      });
      const recipients = new Map<number, any>();
      for (const member of task.team?.teamMembers ?? []) {
        recipients.set(member.accountId, member.account);
      }
      for (const applicant of applicants) {
        recipients.set(applicant.accountId, applicant.account);
      }

      console.log(`Sending task closed notifications to ${recipients.size} team members and applicants`);

      for (const [accountId, account] of recipients) {
        await this.createAndSendNotification({
          accountId,
          taskId: task.id,
          type: NotificationType.TASK_CLOSED,
          account,
          task
        });
      }
    } catch (error) {
      console.error('Failed to send task closed notifications:', error);
    }
  }

  /**
   * 알림 생성 및 발송 (내부 헬퍼)
   */
  private async createAndSendNotification(params: {
    accountId: number;
    taskId: number;
    type: NotificationType;
    account: any;
    task: any;
    metadata?: any;
  }): Promise<void> {
    const { accountId, taskId, type, account, task, metadata } = params;

    // 알림 메시지 생성
    const message = this.generateMessage(type, task, metadata);

    // DB에 알림 저장
    const notification = await prisma.notification.create({
      data: {
        accountId,
        taskId,
        type,
        channel: NotificationChannel.KAKAO,
        status: 'PENDING',
        message,
        metadata: metadata || null
      }
    });

    // WebSocket으로 실시간 알림 전송
    try {
      webSocketService.sendNotificationToUser(accountId, {
        id: notification.id,
        type,
        message,
        taskId,
        createdAt: notification.createdAt,
        isRead: false,
        metadata: metadata || null
      });
    } catch (error) {
      console.error('[NotificationService] Failed to send WebSocket notification:', error);
    }

    // 비동기로 실제 알림 발송 (카카오톡/이메일)
    setImmediate(async () => {
      try {
        await this.sendActualNotification(notification.id, account, task, type, message);
      } catch (error) {
        console.error('[NotificationService] Failed to send notification:', error);
      }
    });
  }

  /**
   * 실제 알림 발송 (카카오톡 + 이메일)
   */
  private async sendActualNotification(
    notificationId: number,
    account: any,
    task: any,
    type: NotificationType,
    message: string
  ): Promise<void> {
    let kakaoSuccess = false;
    let emailSuccess = false;
    let workAlertSuccess = false;

    const kakaoEnabled = configService.get('WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED', 'false') === 'true';
    if (kakaoEnabled && account.phone) {
      const templateId = this.getTemplateId(type);
      const variables = this.getTemplateVariables(type, task);

      kakaoSuccess = await this.solapiProvider.sendKakaoNotification({
        to: account.phone,
        templateId,
        variables
      });
    }

    // 이메일 발송
    if (account.email) {
      const emailHtml = this.generateEmailHtml(type, task, message);
      const subject = this.getEmailSubject(type);

      try {
        emailSuccess = await this.emailProvider.sendEmail({
          to: account.email,
          subject,
          html: emailHtml,
        });
      } catch (error) {
        console.error('[NotificationService] email send failed', (error as Error).message);
      }
    }

    try {
      workAlertSuccess = await sendWorkAlert(
        { accountId: account.accountId, email: account.email },
        {
          title: this.getEmailSubject(type),
          body: message,
          url: workschdTaskNotifyPath(type, task.id),
          tag: `workschd-${notificationId}`,
        },
      );
    } catch (error) {
      console.error('[NotificationService] work alert failed', (error as Error).message);
    }

    const status = kakaoSuccess || emailSuccess || workAlertSuccess ? 'SENT' : 'FAILED';

    await prisma.notification.update({
      where: { id: notificationId },
      data: {
        status,
        sentAt: new Date()
      }
    });
  }

  /**
   * 알림 메시지 생성
   */
  private readonly kstFmt = { timeZone: 'Asia/Seoul' as const };

  private formatKstDate(value: Date | string): string {
    return new Date(value).toLocaleDateString('ko-KR', this.kstFmt);
  }

  private formatKstTime(value: Date | string): string {
    return new Date(value).toLocaleTimeString('ko-KR', {
      ...this.kstFmt,
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  private generateMessage(type: NotificationType, task: any, metadata?: any): string {
    const startDate = this.formatKstDate(task.startDateTime);
    const startTime = this.formatKstTime(task.startDateTime);

    switch (type) {
      case NotificationType.TASK_CREATED:
        return `새 근무가 등록되었습니다: ${task.title} (${task.shop.name}, ${startDate} ${startTime})`;

      case NotificationType.JOIN_REQUEST:
        return `${metadata?.helperName}님이 "${task.title}" 근무 참여를 신청했습니다.`;

      case NotificationType.JOIN_APPROVED:
        return `"${task.title}" 근무 참여 신청이 승인되었습니다.`;

      case NotificationType.JOIN_REJECTED:
        return `"${task.title}" 근무 참여 신청이 거절되었습니다.`;

      case NotificationType.TASK_CLOSED:
        return `"${task.title}" 근무 모집이 마감되었습니다.`;

      case NotificationType.TASK_UPDATED: {
        const endDate = this.formatKstDate(task.endDateTime);
        const endTime = this.formatKstTime(task.endDateTime);
        const place = task.shop?.name ?? '';
        return `"${task.title}" 근무 정보가 변경되었습니다. (${place}, ${startDate} ${startTime} ~ ${endDate} ${endTime})`;
      }

      case NotificationType.TASK_CANCELLED:
        return `"${task.title}" 근무가 취소되었습니다.`;

      case NotificationType.CHECKED_IN:
        return `${metadata?.workerName}님이 "${task.title}" 근무에 출근했습니다.`;

      case NotificationType.CHECKED_OUT:
        return `${metadata?.workerName}님이 "${task.title}" 근무에서 퇴근했습니다.`;

      default:
        return '알림이 있습니다.';
    }
  }

  /**
   * 카카오톡 템플릿 ID 반환
   */
  private getTemplateId(type: NotificationType): string {
    // 실제 Solapi에 등록된 템플릿 ID로 변경 필요
    switch (type) {
      case NotificationType.TASK_CREATED:
        return 'TASK_CREATED_TEMPLATE';
      case NotificationType.JOIN_REQUEST:
        return 'JOIN_REQUEST_TEMPLATE';
      case NotificationType.JOIN_APPROVED:
        return 'JOIN_APPROVED_TEMPLATE';
      case NotificationType.JOIN_REJECTED:
        return 'JOIN_REJECTED_TEMPLATE';
      case NotificationType.TASK_CLOSED:
        return 'TASK_CLOSED_TEMPLATE';
      default:
        return 'DEFAULT_TEMPLATE';
    }
  }

  /**
   * 카카오톡 템플릿 변수 생성
   */
  private getTemplateVariables(type: NotificationType, task: any): any {
    const startDate = this.formatKstDate(task.startDateTime);
    const startTime = this.formatKstTime(task.startDateTime);

    return {
      title: task.title,
      shopName: task.shop?.name || '',
      startDate,
      startTime,
      workerCount: task.workerCount,
      currentWorkerCount: task.currentWorkerCount
    };
  }

  /**
   * 이메일 제목 생성
   */
  private getEmailSubject(type: NotificationType): string {
    switch (type) {
      case NotificationType.TASK_CREATED:
        return '[Workschd] 새 근무가 등록되었습니다';
      case NotificationType.JOIN_REQUEST:
        return '[Workschd] 참여 신청이 있습니다';
      case NotificationType.JOIN_APPROVED:
        return '[Workschd] 참여 신청이 승인되었습니다';
      case NotificationType.JOIN_REJECTED:
        return '[Workschd] 참여 신청이 거절되었습니다';
      case NotificationType.TASK_CLOSED:
        return '[Workschd] 인원이 마감되었습니다';
      case NotificationType.TASK_UPDATED:
        return '[Workschd] 근무 정보가 변경되었습니다';
      case NotificationType.TASK_CANCELLED:
        return '[Workschd] 근무가 취소되었습니다';
      default:
        return '[Workschd] 알림';
    }
  }

  /**
   * 이메일 HTML 생성
   */
  private generateEmailHtml(type: NotificationType, task: any, message: string): string {
    const frontendUrl = configService.get('FRONTEND_URL', 'http://localhost:8080')!;
    const startDate = this.formatKstDate(task.startDateTime);
    const startTime = this.formatKstTime(task.startDateTime);

    let content = `
      <p>${message}</p>
      <hr>
      <h3>상세 정보</h3>
      <ul>
        <li><strong>제목:</strong> ${task.title}</li>
        <li><strong>장례식장:</strong> ${task.shop?.name || ''}</li>
        <li><strong>일시:</strong> ${startDate} ${startTime}</li>
        <li><strong>필요 인원:</strong> ${task.workerCount}명</li>
        <li><strong>현재 인원:</strong> ${task.currentWorkerCount}명</li>
      </ul>
    `;

    if (task.description) {
      content += `<p><strong>설명:</strong><br>${task.description}</p>`;
    }

    return this.emailProvider.createEmailTemplate({
      title: this.getEmailSubject(type),
      content,
      buttonText: '자세히 보기',
      buttonUrl: workschdTaskNotifyAbsoluteUrl(type, task.id, frontendUrl),
    });
  }

  /**
   * 알림 목록 조회
   */
  async getNotifications(params: {
    accountId: number;
    page: number;
    size: number;
    type?: string;
    status?: string;
  }): Promise<{ content: any[]; totalElements: number; totalPages: number }> {
    const where: any = { accountId: params.accountId };

    // Ensure size is at least 1
    const size = Math.max(params.size, 1);

    if (params.type) {
      where.type = params.type;
    }

    if (params.status) {
      where.status = params.status;
    }

    const [notifications, total] = await Promise.all([
      prisma.notification.findMany({
        where,
        include: {
          task: {
            include: { shop: true }
          }
        },
        skip: params.page * size,
        take: size,
        orderBy: { createdAt: 'desc' }
      }),
      prisma.notification.count({ where })
    ]);

    // Parse metadata JSON string to object
    const parsedNotifications = notifications.map(n => ({
      ...n,
      metadata: n.metadata
    }));

    return {
      content: parsedNotifications,
      totalElements: total,
      totalPages: Math.ceil(total / size)
    };
  }

  /**
   * 알림 단건 조회
   */
  async getNotificationById(notificationId: number, accountId: number): Promise<any | null> {
    const notification = await prisma.notification.findUnique({
      where: { id: notificationId },
      include: { task: { include: { shop: true } } }
    });

    if (!notification || notification.accountId !== accountId) {
      return null;
    }

    return notification;
  }

  /**
   * 알림 읽음 처리
   */
  async markAsRead(notificationId: number, accountId: number): Promise<boolean> {
    try {
      const notification = await prisma.notification.findUnique({
        where: { id: notificationId }
      });

      if (!notification || notification.accountId !== accountId) {
        return false;
      }

      await prisma.notification.update({
        where: { id: notificationId },
        data: { isRead: true }
      });

      return true;
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
      return false;
    }
  }

  /**
   * 알림 삭제
   */
  async deleteNotification(notificationId: number, accountId: number): Promise<boolean> {
    try {
      const notification = await prisma.notification.findUnique({
        where: { id: notificationId }
      });

      if (!notification || notification.accountId !== accountId) {
        return false;
      }

      await prisma.notification.delete({
        where: { id: notificationId }
      });

      return true;
    } catch (error) {
      console.error('Failed to delete notification:', error);
      return false;
    }
  }

  /**
   * 읽지 않은 알림 개수 조회
   */
  async getUnreadCount(accountId: number): Promise<number> {
    try {
      const count = await prisma.notification.count({
        where: {
          accountId,
          isRead: false
        }
      });

      return count;
    } catch (error) {
      console.error('Failed to get unread count:', error);
      return 0;
    }
  }

  /**
   * 모든 알림 읽음 처리
   */
  async markAllAsRead(accountId: number): Promise<void> {
    try {
      await prisma.notification.updateMany({
        where: {
          accountId,
          isRead: false
        },
        data: {
          isRead: true
        }
      });
    } catch (error) {
      console.error('Failed to mark all as read:', error);
      throw error;
    }
  }

  /**
   * 체크인 알림 전송 (팀장에게)
   */
  async sendCheckInNotification(
    taskId: number,
    workerAccountId: number
  ): Promise<void> {
    try {
      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: { shop: true }
      });

      if (!task) {
        console.error('Task not found:', taskId);
        return;
      }

      const worker = await prisma.account.findUnique({
        where: { accountId: workerAccountId }
      });

      if (!worker) {
        console.error('Worker not found:', workerAccountId);
        return;
      }

      // 팀장 찾기
      const teamLeader = await prisma.teamMember.findFirst({
        where: {
          teamId: task.teamId,
          role: 'LEADER'
        },
        include: { account: true }
      });

      if (!teamLeader) {
        console.error('Team leader not found for team:', task.teamId);
        return;
      }

      await this.createAndSendNotification({
        accountId: teamLeader.accountId,
        taskId: task.id,
        type: NotificationType.CHECKED_IN,
        account: teamLeader.account,
        task,
        metadata: {
          workerName: worker.username
        }
      });
    } catch (error) {
      console.error('Failed to send check-in notification:', error);
    }
  }

  /**
   * 체크아웃 알림 전송 (팀장에게)
   */
  async sendCheckOutNotification(
    taskId: number,
    workerAccountId: number
  ): Promise<void> {
    try {
      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: { shop: true }
      });

      if (!task) {
        console.error('Task not found:', taskId);
        return;
      }

      const worker = await prisma.account.findUnique({
        where: { accountId: workerAccountId }
      });

      if (!worker) {
        console.error('Worker not found:', workerAccountId);
        return;
      }

      // 팀장 찾기
      const teamLeader = await prisma.teamMember.findFirst({
        where: {
          teamId: task.teamId,
          role: 'LEADER'
        },
        include: { account: true }
      });

      if (!teamLeader) {
        console.error('Team leader not found for team:', task.teamId);
        return;
      }

      await this.createAndSendNotification({
        accountId: teamLeader.accountId,
        taskId: task.id,
        type: NotificationType.CHECKED_OUT,
        account: teamLeader.account,
        task,
        metadata: {
          workerName: worker.username
        }
      });
    } catch (error) {
      console.error('Failed to send check-out notification:', error);
    }
  }
}
