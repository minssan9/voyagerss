// 소셜 로그인은 외부(OAuth)를 거쳐 /auth/callback 으로 돌아오므로 redirect 를 sessionStorage 에 보관한다
const KEY = 'voy-post-login-redirect'

/** 같은 사이트 내부 경로만 허용 (open redirect 방지) */
export function safeRedirect(value: unknown): string {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : ''
}

export function rememberPostLoginRedirect(value: unknown) {
  try {
    const path = safeRedirect(value)
    if (path) sessionStorage.setItem(KEY, path)
    else sessionStorage.removeItem(KEY)
  } catch {
    // storage 접근 불가 (private mode 등)
  }
}

export function takePostLoginRedirect(): string {
  try {
    const path = safeRedirect(sessionStorage.getItem(KEY))
    sessionStorage.removeItem(KEY)
    return path
  } catch {
    return ''
  }
}
