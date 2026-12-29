import axios from 'axios';
import { isBackgroundJobsEnabled } from '../../config/background-jobs';
import { sendTelegram, telegramBotToken } from './senders/telegram-sender';
import { NotifyChannelService } from './notify-channel.service';

let started = false;
let offset = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function startTelegramLinkPoller(channels: NotifyChannelService): void {
  if (!isBackgroundJobsEnabled()) return;
  if (started) return;
  started = true;
  void loop(channels);
}

async function loop(channels: NotifyChannelService): Promise<void> {
  console.log('[TelegramLink] Poller started (existing TELEGRAM_BOT_TOKEN)');
  while (true) {
    const token = telegramBotToken();
    if (!token) {
      await sleep(15000);
      continue;
    }
    try {
      const res = await axios.get(`https://api.telegram.org/bot${token}/getUpdates`, {
        params: { offset, timeout: 25, allowed_updates: ['message'] },
        timeout: 35000,
      });
      const updates = (res.data?.result ?? []) as Array<{
        update_id: number;
        message?: { text?: string; chat?: { id?: number } };
      }>;
      for (const update of updates) {
        offset = update.update_id + 1;
        const text = update.message?.text?.trim() ?? '';
        const chatId = update.message?.chat?.id;
        if (!chatId) continue;
        if (text === '/stop') {
          await channels.disableTelegramChat(String(chatId));
          await sendTelegram(
            String(chatId),
            '알림 수신을 중지했습니다. 다시 받으려면 프로필에서 채널을 연결하세요.',
          );
          continue;
        }
        const start = text.match(/^\/start(?:@\w+)?(?:\s+(.+))?$/);
        if (!start) continue;
        const payload = (start[1] ?? '').trim();
        if (!payload) {
          await sendTelegram(String(chatId), '프로필 페이지에서 텔레그램 연결을 눌러 주세요.');
          continue;
        }
        const linked = await channels.redeemTelegramStart(payload, String(chatId));
        const okText =
          linked === 'WORKSCHD'
            ? '업무 알림이 연결되었습니다. 근무 모집, 승인, 변경 알림을 보내 드립니다.'
            : linked === 'TELEGRAM'
              ? '텔레그램 연동이 완료되었습니다. 매일 20시에 DART 알림을 보냅니다.'
              : '연결 코드가 만료되었거나 올바르지 않습니다. 프로필에서 다시 연결해 주세요.';
        await sendTelegram(String(chatId), okText);
      }
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      if (status === 409) {
        console.warn('[TelegramLink] getUpdates conflict — another process is polling this bot');
      } else {
        console.warn('[TelegramLink] poll failed', (err as Error).message);
      }
      await sleep(5000);
    }
  }
}
