import { PrismaClient as IdentityClient } from '@prisma/client-identity';
import webpush from 'web-push';
import { commonPrisma } from '../../../config/prisma';
import { configService } from '../../../config/config-service';
import { sendTelegram } from './telegram-sender';

const identityPrisma = new IdentityClient();
const PUSH_TIMEOUT_MS = 12_000;

type StoredPushSub = PushSubscriptionInput & { createdAt: string };

interface PushSubscriptionInput {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

function configureVapid(): boolean {
  const publicKey = configService.get('VAPID_PUBLIC_KEY', '');
  const privateKey = configService.get('VAPID_PRIVATE_KEY', '');
  const subject = configService.get('VAPID_SUBJECT', 'mailto:admin@voyagerss.com')!;
  if (!publicKey || !privateKey) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

async function resolveIdentityUserId(account: { accountId: number; email?: string | null }): Promise<string | null> {
  const link = await identityPrisma.moduleLink.findFirst({
    where: { module: 'workschd', subjectId: String(account.accountId) },
    select: { userId: true },
  });
  if (link) return link.userId;
  const email = account.email?.trim();
  if (!email) return null;
  const user = await identityPrisma.user.findFirst({ where: { email }, select: { id: true } });
  return user?.id ?? null;
}

function parsePushTargets(raw: string | null): StoredPushSub[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredPushSub[]) : [];
  } catch {
    return [];
  }
}

async function sendPushBatch(
  userId: string,
  payload: { title: string; body: string; url: string; tag: string },
): Promise<boolean> {
  if (!configureVapid()) return false;
  let row: { id: number; target: string | null } | null = null;
  try {
    row = await commonPrisma.notifyChannel.findUnique({
      where: { userId_channel: { userId, channel: 'WEBPUSH' } },
      select: { id: true, target: true },
    });
  } catch (err) {
    console.warn('[work-alert] notify_channel lookup failed', (err as Error).message);
    return false;
  }
  if (!row?.target) return false;

  const subs = parsePushTargets(row.target);
  if (!subs.length) return false;

  const dead: string[] = [];
  let any = false;
  for (const sub of subs) {
    const send = webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth },
      },
      JSON.stringify(payload),
    );
    try {
      await Promise.race([
        send,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('push timeout')), PUSH_TIMEOUT_MS),
        ),
      ]);
      any = true;
    } catch (err: unknown) {
      const status = (err as { statusCode?: number })?.statusCode;
      if (status === 404 || status === 410) dead.push(sub.endpoint);
    }
  }

  if (dead.length) {
    const next = subs.filter((s) => !dead.includes(s.endpoint));
    try {
      await commonPrisma.notifyChannel.update({
        where: { id: row.id },
        data: { target: next.length ? JSON.stringify(next) : null },
      });
    } catch (err) {
      console.warn('[work-alert] push subscription cleanup failed', (err as Error).message);
    }
  }
  return any;
}

export async function sendWorkAlert(
  account: { accountId: number; email?: string | null },
  alert: { title: string; body: string; url: string; tag: string },
): Promise<boolean> {
  const userId = await resolveIdentityUserId(account);
  if (!userId) return false;

  const frontendUrl = (configService.get('FRONTEND_URL', 'http://localhost:8080') ?? '').replace(/\/$/, '');
  const absoluteUrl = alert.url.startsWith('http') ? alert.url : `${frontendUrl}${alert.url}`;

  let telegramOk = false;
  try {
    const tg = await commonPrisma.notifyChannel.findFirst({
      where: {
        userId,
        channel: 'WORKSCHD',
        enabled: true,
        verifiedAt: { not: null },
        target: { not: null },
      },
    });
    if (tg?.target) {
      telegramOk = await sendTelegram(tg.target, `${alert.body}\n${absoluteUrl}`);
    }
  } catch (err) {
    console.warn('[work-alert] telegram send failed', (err as Error).message);
  }

  let pushOk = false;
  try {
    pushOk = await sendPushBatch(userId, {
      title: alert.title,
      body: alert.body,
      url: alert.url,
      tag: alert.tag,
    });
  } catch (err) {
    console.warn('[work-alert] web push failed', (err as Error).message);
  }

  return telegramOk || pushOk;
}