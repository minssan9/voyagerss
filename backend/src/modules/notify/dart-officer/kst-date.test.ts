import { kstYyyymmdd, kstYyyymmddDaysAgo } from './kst-date';

describe('kst dates', () => {
  it('uses Seoul calendar day at 20:00 KST', () => {
    const atEightPm = new Date('2026-12-22T11:00:00.000Z');
    expect(kstYyyymmdd(atEightPm)).toBe('20261222');
    expect(kstYyyymmddDaysAgo(1, atEightPm)).toBe('20261221');
  });
});
