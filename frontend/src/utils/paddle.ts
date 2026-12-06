/**
 * Paddle.js v2 — 결제할 때만 CDN 스크립트를 불러온다 (npm 의존성 없음)
 * 예) await openPaddleCheckout({ token, env: 'sandbox', transactionId, email, locale: 'ko', onCompleted })
 */
const PADDLE_SRC = 'https://cdn.paddle.com/paddle/v2/paddle.js'

declare global {
  interface Window { Paddle?: any }
}

let loading: Promise<any> | null = null
let initializedToken = ''
let completedHandler: (() => void) | null = null

function loadScript(): Promise<any> {
  if (window.Paddle) return Promise.resolve(window.Paddle)
  loading ??= new Promise((resolve, reject) => {
    const el = document.createElement('script')
    el.src = PADDLE_SRC
    el.async = true
    el.onload = () => resolve(window.Paddle)
    el.onerror = () => {
      loading = null
      reject(new Error('Failed to load Paddle.js'))
    }
    document.head.appendChild(el)
  })
  return loading
}

export interface PaddleCheckoutOptions {
  token: string
  env: string
  transactionId: string
  email?: string
  locale?: string
  onCompleted?: () => void
}

export async function openPaddleCheckout(opts: PaddleCheckoutOptions) {
  const Paddle = await loadScript()
  if (initializedToken !== opts.token) {
    if (opts.env !== 'production') Paddle.Environment.set('sandbox')
    Paddle.Initialize({
      token: opts.token,
      eventCallback: (e: { name?: string }) => {
        if (e?.name === 'checkout.completed') completedHandler?.()
      },
    })
    initializedToken = opts.token
  }
  completedHandler = opts.onCompleted ?? null
  Paddle.Checkout.open({
    transactionId: opts.transactionId,
    customer: opts.email ? { email: opts.email } : undefined,
    settings: { displayMode: 'overlay', locale: opts.locale, theme: 'dark' },
  })
}
