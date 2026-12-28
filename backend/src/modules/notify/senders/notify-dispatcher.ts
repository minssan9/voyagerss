import { commonPrisma } from '../../../config/prisma';
import { EmailProvider } from '../../workschd/services/notification/EmailProvider';
import { buildDigestHtml } from '../dart-officer/dart-officer-message';
import { sendSlack } from './slack-sender';
import { sendTelegram } from './telegram-sender';

const emailProvider = new EmailProvider();

export async function dispatchDigest(text: string): Promise<{ recipients: number; sent: number }> {
  const channels = await commonPrisma.notifyChannel.findMany({
    where: { enabled: true, verifiedAt: { not: null }, target: { not: null } },
  });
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
