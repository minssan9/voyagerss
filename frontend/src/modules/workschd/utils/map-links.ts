export function buildKakaoMapUrl(query?: string | null): string {
  const q = (query || '').trim()
  return q ? `https://map.kakao.com/link/search/${encodeURIComponent(q)}` : ''
}

export function buildNaverMapUrl(query?: string | null): string {
  const q = (query || '').trim()
  return q ? `https://map.naver.com/p/search/${encodeURIComponent(q)}` : ''
}
