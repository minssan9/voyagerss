import axios from 'axios';

export async function sendSlack(webhookUrl: string, text: string): Promise<boolean> {
  try {
    await axios.post(webhookUrl, { text }, { timeout: 8000 });
    return true;
  } catch (err) {
    console.warn('[notify] slack send failed', (err as Error).message);
    return false;
  }
}

export function isSlackWebhookUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname === 'hooks.slack.com';
  } catch {
    return false;
  }
}
