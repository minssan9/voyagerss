import { commonPrisma } from '../../../config/prisma';
import { EmailProvider } from '../../workschd/services/notification/EmailProvider';
import { buildDigestHtml } from '../dart-officer/dart-officer-message';
import { sendSlack } from './slack-sender';
import { sendTelegram } from './telegram-sender';

const emailProvider = new EmailProvider();

export async function dispatchDigest(text: string): Promise<{ recipients: number; sent: number }> {
  let channels: Awaited<ReturnType<typeof commonPrisma.notifyChannel.findMany>> = [];
  try {
    channels = await commonPrisma.notifyChannel.findMany({
      where: {
        channel: { in: ['EMAIL', 'SLACK', 'TELEGRAM'] },
        enabled: true,
        verifiedAt: { not: null },
        target: { not: null },
      },
    });
  } catch (err) {
    console.warn('[dispatchDigest] notify_channel query failed', (err as Error).message);
    return { recipients: 0, sent: 0 };
  }
  let sent = 0;
  const subject = text.split('\n')[0] ?? '[DART] 임원·주요주주 소유상황';
  for (const ch of channels) {
    const target = ch.target!;
    let ok = false;
    if (ch.channel === 'EMAIL') {
      ok = await emailProvider.sendEmail({
        to: target,
        subject,
        html: buildDigestHtml(text),
        text,
      });
    } else if (ch.channel === 'SLACK') {
      ok = await sendSlack(target, text);
    } else if (ch.channel === 'TELEGRAM') {
      ok = await sendTelegram(target, text);
    }
    if (ok) sent += 1;
  }
  return { recipients: channels.length, sent };
}
