// Claude Code / Grok Build / Gemini CLI 로그에서 날짜별 토큰 합계만 뽑는다. 대화 내용과 키는 결과에 넣지 않는다.
import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'

const DAY_MS = 86_400_000
const DAYS = 8
const QUOTA_MAX_AGE_MS = 2 * 3_600_000

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0)
const timeOf = (v) => (typeof v === 'number' ? (v < 1e11 ? v * 1000 : v) : Date.parse(v))
const localDate = (ms) => {
  const d = new Date(ms)
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-')
}
const jsonLines = (text) =>
  text.split('\n').flatMap((line) => {
    if (!line.trim()) return []
    try {
      return [JSON.parse(line)]
    } catch {
      return [] // 쓰는 중인 마지막 줄
    }
  })

// 응답 1개가 여러 줄로 기록되므로 메시지 id를 키로 쓰고 마지막 값만 남긴다
export function parseClaude(text, path) {
  return jsonLines(text).flatMap((m, i) => {
    const u = m?.message?.usage
    const at = timeOf(m?.timestamp)
    if (m?.type !== 'assistant' || !u || !at) return []
    const tokens =
      num(u.input_tokens) + num(u.output_tokens) + num(u.cache_creation_input_tokens) + num(u.cache_read_input_tokens)
    return [{ key: m.message.id || `${path}:${i}`, at, tokens }]
  })
}

export function parseGrok(text) {
  const turns = JSON.parse(text).turns
  return (Array.isArray(turns) ? turns : Object.values(turns || {})).flatMap((turn) => {
    const u = turn?.usage || turn
    const at = timeOf(turn?.endedAt ?? turn?.updatedAt)
    const tokens = num(u?.totalTokens) || num(u?.inputTokens) + num(u?.outputTokens)
    // resume/fork 세션은 이전 turn을 그대로 물려받으므로 시각+토큰으로 중복을 없앤다
    return at && tokens ? [{ key: `${at}:${tokens}`, at, tokens }] : []
  })
}

export function parseGemini(text, path) {
  const messages = path.endsWith('.jsonl') ? jsonLines(text) : JSON.parse(text).messages || []
  return messages.flatMap((m, i) => {
    const k = m?.tokens
    const at = timeOf(m?.timestamp)
    if (!k || !at) return []
    const tokens = num(k.total) || num(k.input) + num(k.output) + num(k.thoughts) + num(k.tool)
    return [{ key: m.id || `${path}:${i}`, at, tokens }]
  })
}

async function* walk(dir) {
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const entry of entries) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(path)
    else yield path
  }
}

// 바뀐 파일만 다시 읽는다 (path -> { stamp, turns })
const cache = new Map()

async function service(dirs, match, parse, oldest) {
  const turns = new Map()
  for (const dir of dirs) {
    for await (const path of walk(dir)) {
      if (!match(path)) continue
      try {
        const info = await stat(path)
        if (info.mtimeMs < oldest) {
          cache.delete(path)
          continue
        }
        const stamp = `${info.mtimeMs}:${info.size}`
        let hit = cache.get(path)
        if (hit?.stamp !== stamp) {
          hit = { stamp, turns: parse(await readFile(path, 'utf8'), path) }
          cache.set(path, hit)
        }
        for (const turn of hit.turns) turns.set(turn.key, turn)
      } catch (e) {
        console.error(`skip ${path}: ${e.name}`)
      }
    }
  }
  if (!turns.size) return null
  const sums = new Map()
  for (const { at, tokens } of turns.values()) {
    if (at >= oldest) sums.set(localDate(at), (sums.get(localDate(at)) || 0) + tokens)
  }
  return { days: [...sums].sort().map(([date, tokens]) => ({ date, tokens })) }
}

// 호스트의 grok-quota.sh가 저장한 `grok usage --json`. 오래됐으면 옛 값을 보여주지 않는다
async function quota(path, now) {
  try {
    if (now - (await stat(path)).mtimeMs > QUOTA_MAX_AGE_MS) return null
    const q = JSON.parse(await readFile(path, 'utf8'))
    if (typeof q.usedPercent !== 'number') return null
    return { usedPercent: q.usedPercent, resetsAt: q.resetsAt ?? null, period: q.period ?? null }
  } catch {
    return null
  }
}

export async function collect({ claude, grok, gemini, quotaFile }, now = Date.now()) {
  const oldest = now - DAYS * DAY_MS
  const [grokQuota, claudeUsage, buildUsage, geminiUsage] = await Promise.all([
    quota(quotaFile, now),
    service([claude], (p) => p.endsWith('.jsonl'), parseClaude, oldest),
    service(grok, (p) => p.endsWith('/usage.json'), parseGrok, oldest),
    service([gemini], (p) => /\/chats\/.*\.jsonl?$/.test(p), parseGemini, oldest),
  ])
  return {
    updatedAt: new Date(now).toISOString(),
    grok: grokQuota,
    services: { claude: claudeUsage, build: buildUsage, gemini: geminiUsage, bot: null },
  }
}
