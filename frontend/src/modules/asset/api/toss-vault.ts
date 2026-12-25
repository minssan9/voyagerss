// 토스 Open API 키를 이 기기에만 보관. 사용자 비밀번호 → PBKDF2 → AES-GCM 으로 암호화해 localStorage 에 저장, 평문은 메모리에만 존재
export interface TossCredentials {
  clientId: string
  clientSecret: string
}

const PREFIX = 'voy-toss-vault:'
const ITERATIONS = 600_000 // OWASP 2023 PBKDF2-SHA256 권고치

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function deriveKey(passphrase: string, salt: Uint8Array) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export const tossVault = {
  has: (userKey: string) => {
    try {
      return !!localStorage.getItem(PREFIX + userKey)
    } catch {
      return false
    }
  },

  async save(userKey: string, creds: TossCredentials, passphrase: string) {
    const salt = crypto.getRandomValues(new Uint8Array(16))
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const key = await deriveKey(passphrase, salt)
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(creds)))
    localStorage.setItem(PREFIX + userKey, JSON.stringify({ v: 1, salt: b64(salt), iv: b64(iv), ct: b64(ct) }))
  },

  /** 비밀번호가 틀리면 AES-GCM 인증 실패로 reject */
  async load(userKey: string, passphrase: string): Promise<TossCredentials> {
    const raw = localStorage.getItem(PREFIX + userKey)
    if (!raw) throw new Error('no stored credentials')
    const { salt, iv, ct } = JSON.parse(raw)
    const key = await deriveKey(passphrase, unb64(salt))
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct))
    return JSON.parse(new TextDecoder().decode(pt))
  },

  clear: (userKey: string) => localStorage.removeItem(PREFIX + userKey),
}
