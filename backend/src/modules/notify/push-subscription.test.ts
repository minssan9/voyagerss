import { assertValidPushSubscription, isAllowedPushEndpoint } from './push-subscription';

describe('push subscription validation', () => {
  it('allows known push hosts', () => {
    expect(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/x')).toBe(true);
    expect(isAllowedPushEndpoint('https://xx.push.services.mozilla.com/wpush/v2/x')).toBe(true);
    expect(isAllowedPushEndpoint('http://evil.example/x')).toBe(false);
    expect(isAllowedPushEndpoint('https://evil.example/x')).toBe(false);
  });

  it('rejects invalid keys', () => {
    expect(() =>
      assertValidPushSubscription({
        endpoint: 'https://fcm.googleapis.com/fcm/send/x',
        keys: { p256dh: '', auth: 'a' },
      }),
    ).toThrow();
  });
});