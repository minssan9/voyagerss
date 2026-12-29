import { describe, it, expect } from 'vitest'
import { getNextCronRun, SCRAPER_CRON_PRESETS } from './cron-preview'
import { buildKakaoMapUrl, buildNaverMapUrl } from './map-links'

describe('cron-preview', () => {
  it('computes the next 30-minute interval run', () => {
    const base = new Date(2026, 11, 29, 10, 12, 0)
    const next = getNextCronRun('*/30 * * * *', base)
    expect(next).not.toBeNull()
    expect(next!.getHours()).toBe(10)
    expect(next!.getMinutes()).toBe(30)
  })

  it('computes daily 08:00 run on the next day when past 08:00', () => {
    const base = new Date(2026, 11, 29, 9, 0, 0)
    const next = getNextCronRun('0 8 * * *', base)
    expect(next).not.toBeNull()
    expect(next!.getDate()).toBe(30)
    expect(next!.getHours()).toBe(8)
    expect(next!.getMinutes()).toBe(0)
  })

  it('returns null for malformed cron expressions', () => {
    expect(getNextCronRun('invalid')).toBeNull()
    expect(getNextCronRun('* * *')).toBeNull()
  })

  it('provides valid presets', () => {
    const base = new Date(2026, 11, 29, 10, 0, 0)
    for (const preset of SCRAPER_CRON_PRESETS) {
      expect(getNextCronRun(preset.expression, base)).not.toBeNull()
    }
  })
})

describe('map-links', () => {
  it('encodes Kakao and Naver search URLs cleanly', () => {
    expect(buildKakaoMapUrl('인천 길병원 장례식장')).toBe(
      `https://map.kakao.com/link/search/${encodeURIComponent('인천 길병원 장례식장')}`,
    )
    expect(buildNaverMapUrl('인천 길병원 장례식장')).toBe(
      `https://map.naver.com/p/search/${encodeURIComponent('인천 길병원 장례식장')}`,
    )
    expect(buildKakaoMapUrl('   ')).toBe('')
  })
})
