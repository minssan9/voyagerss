const MAX_KEY_LEN = 512;
const MAX_ENDPOINT_LEN = 2048;

export interface PushSubscriptionKeys {
  p256dh: string;
  auth: string;
}

export interface PushSubscriptionInput {
  endpoint: string;
  keys: PushSubscriptionKeys;
}

export function isAllowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (endpoint.length > MAX_ENDPOINT_LEN) return false;
  const host = url.hostname;
  if (host === 'fcm.googleapis.com') return true;
  return (
    host.endsWith('.push.apple.com') ||
    host.endsWith('.push.services.mozilla.com') ||
    host.endsWith('.notify.windows.com')
  );
}

export function assertValidPushSubscription(sub: PushSubscriptionInput): void {
  if (!isAllowedPushEndpoint(sub.endpoint)) {
    throw new Error('Invalid push endpoint');
  }
  const { p256dh, auth } = sub.keys ?? ({} as PushSubscriptionKeys);
  if (typeof p256dh !== 'string' || typeof auth !== 'string' || !p256dh.trim() || !auth.trim()) {
    throw new Error('Invalid push keys');
  }
  if (p256dh.length > MAX_KEY_LEN || auth.length > MAX_KEY_LEN) {
    throw new Error('Invalid push keys');
  }
}