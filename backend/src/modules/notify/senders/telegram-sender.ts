import axios from 'axios';
import { configService } from '../../../config/config-service';

export function telegramBotToken(): string {
  return configService.get('TELEGRAM_BOT_TOKEN', '') || process.env.TELEGRAM_BOT_TOKEN || '';
}

export async function sendTelegram(chatId: string, text: string): Promise<boolean> {
  const token = telegramBotToken();
  if (!token) {
    console.warn('[notify] TELEGRAM_BOT_TOKEN missing');
    return false;
  }
  try {
    await axios.post(
      `https://api.telegram.org/bot${token}/sendMessage`,
      { chat_id: chatId, text, disable_web_page_preview: true },
      { timeout: 8000 },
    );
    return true;
  } catch (err) {
    console.warn('[notify] telegram send failed', (err as Error).message);
    return false;
  }
}

export async function fetchTelegramBotUsername(): Promise<string> {
  const configured = (configService.get('TELEGRAM_BOT_USERNAME', '') || '').replace(/^@/, '');
  if (configured) return configured;
  const token = telegramBotToken();
  if (!token) return '';
  const res = await axios.get(`https://api.telegram.org/bot${token}/getMe`, { timeout: 8000 });
  return String(res.data?.result?.username ?? '');
}
