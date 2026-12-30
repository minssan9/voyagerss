import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { collect } from '../collect.mjs'

const total = (s) => s.days.reduce((sum, d) => sum + d.tokens, 0)

test('collects per-day tokens, dedupes, and leaks no conversation text', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'ai-usage-'))
  t.after(() => rm(root, { recursive: true }))
  const put = async (path, content) => {
    await mkdir(join(root, path, '..'), { recursive: true })
    await writeFile(join(root, path), content)
  }
  const at = new Date().toISOString()
  const old = new Date(Date.now() - 20 * 86_400_000).toISOString()
  const claude = (id, output, timestamp = at) =>
    JSON.stringify({
      type: 'assistant',
      timestamp,
      message: {
        id,
        content: 'SECRET',
        usage: { input_tokens: 10, output_tokens: output, cache_creation_input_tokens: 30, cache_read_input_tokens: 40 },
      },
    })
  await put('claude/p/a.jsonl', [claude('m1', 5), claude('m1', 20), claude('m0', 1, old), '{"type":'].join('\n'))
  const turn = { endedAt: at, totalTokens: 100 }
  await put('grok/cwd/s1/usage.json', JSON.stringify({ turns: [turn] }))
  await put('grok/cwd/s2/usage.json', JSON.stringify({ turns: [turn, { endedAt: at, usage: { inputTokens: 150, outputTokens: 50 } }] }))
  await put('gemini/p/chats/session-1.json', JSON.stringify({ messages: [{ id: '1', timestamp: at, tokens: { input: 16, output: 9, thoughts: 2 } }] }))
  await put('gemini/p/chats/session-2.jsonl', JSON.stringify({ id: '2', timestamp: at, tokens: { total: 50 } }))
  await put('gemini/p/logs.json', 'SECRET')
  await put('quota.json', JSON.stringify({ usedPercent: 47.3, resetsAt: at, period: 'weekly', plan: 'Premium' }))

  const sources = { claude: join(root, 'claude'), grok: [join(root, 'grok'), join(root, 'missing')], gemini: join(root, 'gemini'), quotaFile: join(root, 'quota.json') }
  const data = await collect(sources)
  assert.equal(total(data.services.claude), 100)
  assert.equal(total(data.services.build), 300)
  assert.equal(total(data.services.gemini), 77)
  assert.deepEqual(data.grok, { usedPercent: 47.3, resetsAt: at, period: 'weekly' })
  assert.ok(!JSON.stringify(data).includes('SECRET'))

  await put('claude/p/a.jsonl', claude('m1', 120))
  const stale = new Date(Date.now() - 3 * 3_600_000)
  await utimes(join(root, 'quota.json'), stale, stale)
  const next = await collect(sources)
  assert.equal(total(next.services.claude), 200)
  assert.equal(next.grok, null)
})

test('reports null when there are no logs', async () => {
  const data = await collect({ claude: '/nope', grok: ['/nope'], gemini: '/nope', quotaFile: '/nope' })
  assert.equal(data.grok, null)
  assert.deepEqual(data.services, { claude: null, build: null, gemini: null, bot: null })
})
