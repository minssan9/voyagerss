import { BadRequestException, Injectable } from '@nestjs/common';
import crypto from 'node:crypto';
import { commonPrisma } from '../../config/prisma';
import { IdentityPrismaService } from '../identity/identity-prisma.service';
import { EmailProvider } from '../workschd/services/notification/EmailProvider';
import { isSlackWebhookUrl, sendSlack } from './senders/slack-sender';
import { fetchTelegramBotUsername, sendTelegram } from './senders/telegram-sender';

export const NOTIFY_CHANNELS = ['EMAIL', 'SLACK', 'TELEGRAM'] as const;
export type NotifyChannelName = (typeof NOTIFY_CHANNELS)[number];

export interface ChannelView {
  channel: NotifyChannelName;
  enabled: boolean;
  verified: boolean;
  linked: boolean;
  targetMasked: string | null;
}

function maskTarget(channel: string, target: string | null): string | null {
  if (!target) return null;
  if (channel === 'EMAIL') return target;
  if (target.length <= 4) return '****';
  return `${'•'.repeat(Math.min(12, target.length - 4))}${target.slice(-4)}`;
}

@Injectable()
export class NotifyChannelService {
  private readonly email = new EmailProvider();

  constructor(private readonly identityPrisma: IdentityPrismaService) {}

  parseChannel(raw: string): NotifyChannelName {
    const channel = raw.toUpperCase();
    if (!NOTIFY_CHANNELS.includes(channel as NotifyChannelName)) {
      throw new BadRequestException('Unknown channel');
    }
    return channel as NotifyChannelName;
  }

  async list(userId: string, fallbackEmail: string): Promise<ChannelView[]> {
    const rows = await commonPrisma.notifyChannel.findMany({ where: { userId } });
    return NOTIFY_CHANNELS.map((channel) => {
      const row = rows.find((r) => r.channel === channel);
      const target = row?.target ?? (channel === 'EMAIL' ? fallbackEmail || null : null);
      return {
        channel,
        enabled: row?.enabled ?? false,
        verified: Boolean(row?.verifiedAt),
        linked: Boolean(row?.target),
        targetMasked: maskTarget(channel, target),
      };
    });
  }

  async upsert(
    userId: string,
    channel: NotifyChannelName,
    body: { enabled?: boolean; target?: string },
    fallbackEmail: string,
  ): Promise<ChannelView[]> {
    if (channel === 'TELEGRAM' && body.target) {
      throw new BadRequestException('Telegram target is set by the bot link');
    }

    const existing = await commonPrisma.notifyChannel.findUnique({
      where: { userId_channel: { userId, channel } },
    });

    let target = existing?.target ?? null;
    let verifiedAt = existing?.verifiedAt ?? null;

    if (channel === 'EMAIL') {
      const next = (body.target ?? target ?? fallbackEmail).trim();
      if (!next || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
        throw new BadRequestException('Valid email required');
      }
      if (next !== target) verifiedAt = null;
      target = next;
    }

    if (channel === 'SLACK' && body.target !== undefined) {
      const next = body.target.trim();
      if (!isSlackWebhookUrl(next)) {
        throw new BadRequestException('Slack incoming webhook URL required');
      }
      if (next !== target) verifiedAt = null;
      target = next;
    }

    await commonPrisma.notifyChannel.upsert({
      where: { userId_channel: { userId, channel } },
      create: {
        userId,
        channel,
        target,
        enabled: body.enabled ?? true,
        verifiedAt,
      },
      update: {
        target,
        enabled: body.enabled ?? existing?.enabled ?? true,
        verifiedAt,
      },
    });

    return this.list(userId, fallbackEmail);
  }

  async unlink(userId: string, channel: NotifyChannelName, fallbackEmail: string): Promise<ChannelView[]> {
    await commonPrisma.notifyChannel.deleteMany({ where: { userId, channel } });
    return this.list(userId, fallbackEmail);
  }

  async sendTest(userId: string, channel: NotifyChannelName): Promise<{ ok: boolean }> {
    const row = await commonPrisma.notifyChannel.findUnique({
      where: { userId_channel: { userId, channel } },
    });
    if (!row?.target) throw new BadRequestException('Channel is not linked');
    const text = '[DART] 수신 채널 테스트입니다.';
    let ok = false;
    if (channel === 'EMAIL') {
      ok = await this.email.sendEmail({ to: row.target, subject: text, html: `<p>${text}</p>`, text });
    } else if (channel === 'SLACK') {
      ok = await sendSlack(row.target, text);
    } else {
      ok = await sendTelegram(row.target, text);
    }
    if (ok) {
      await commonPrisma.notifyChannel.update({
        where: { id: row.id },
        data: { verifiedAt: new Date(), enabled: true },
      });
    }
    return { ok };
  }

  async issueTelegramLink(userId: string): Promise<{ url: string; expiresAt: string }> {
    const username = await fetchTelegramBotUsername();
    if (!username) throw new BadRequestException('TELEGRAM_BOT_TOKEN is not configured');
    const token = crypto.randomBytes(16).toString('hex');
    const expires = new Date(Date.now() + 10 * 60 * 1000);
    await commonPrisma.notifyChannel.upsert({
      where: { userId_channel: { userId, channel: 'TELEGRAM' } },
      create: {
        userId,
        channel: 'TELEGRAM',
        enabled: true,
        linkToken: token,
        linkExpiresAt: expires,
      },
      update: { linkToken: token, linkExpiresAt: expires, enabled: true },
    });
    return {
      url: `https://t.me/${username}?start=${token}`,
      expiresAt: expires.toISOString(),
    };
  }

  async redeemTelegramStart(token: string, chatId: string): Promise<boolean> {
    const row = await commonPrisma.notifyChannel.findUnique({ where: { linkToken: token } });
    if (!row || row.channel !== 'TELEGRAM') return false;
    if (!row.linkExpiresAt || row.linkExpiresAt.getTime() < Date.now()) return false;
    await commonPrisma.notifyChannel.update({
      where: { id: row.id },
      data: {
        target: chatId,
        verifiedAt: new Date(),
        enabled: true,
        linkToken: null,
        linkExpiresAt: null,
      },
    });
    return true;
  }

  async disableTelegramChat(chatId: string): Promise<void> {
    await commonPrisma.notifyChannel.updateMany({
      where: { channel: 'TELEGRAM', target: chatId },
      data: { enabled: false },
    });
  }

  async defaultEmail(userId: string, jwtEmail: string): Promise<string> {
    if (jwtEmail) return jwtEmail;
    const user = await this.identityPrisma.user.findUnique({ where: { id: userId } });
    return user?.email ?? '';
  }
}
