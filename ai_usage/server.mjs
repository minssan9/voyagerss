import { createServer } from 'node:http'
import { collect } from './collect.mjs'

const PORT = Number(process.env.PORT || 8090)
const INTERVAL_MS = Math.max(60, Number(process.env.INTERVAL_SECONDS) || 300) * 1000
const SOURCES = {
  claude: process.env.CLAUDE_DIR || '/logs/claude',
  grok: (process.env.GROK_DIRS || '/logs/grok-sessions:/logs/grok-agent-host').split(':'),
  gemini: process.env.GEMINI_DIR || '/logs/gemini',
  quotaFile: process.env.GROK_QUOTA_FILE || '/quota/grok-quota.json',
}

let body = ''
let collectedAt = 0

async function refresh() {
  try {
    const data = await collect(SOURCES)
    body = JSON.stringify(data)
    collectedAt = Date.now()
    const state = (v) => (v ? 'ok' : 'none')
    const { claude, build, gemini } = data.services
    console.log(
      `${data.updatedAt} quota=${state(data.grok)} claude=${state(claude)} build=${state(build)} gemini=${state(gemini)}`,
    )
  } catch (e) {
    console.error('collect failed:', e.message)
  }
  setTimeout(refresh, INTERVAL_MS)
}

const server = createServer((req, res) => {
  const path = (req.url || '').split('?')[0]
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
  if (path === '/health') return res.writeHead(Date.now() - collectedAt < 3 * INTERVAL_MS ? 200 : 503).end()
  if (path !== '/ai-usage.json') return res.writeHead(404).end()
  if (!body) return res.writeHead(503).end()
  res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(req.method === 'HEAD' ? undefined : body)
})

await refresh()
server.listen(PORT, () => console.log(`ai-usage on :${PORT}`))
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => process.exit(0))
