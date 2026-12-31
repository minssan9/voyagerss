import { describe, expect, it, vi } from 'vitest'

vi.mock('axios', () => ({ default: { defaults: { headers: { common: {} } }, get: vi.fn(() => Promise.resolve({ data: { content: null } })) } }))

import { applyConsultingContent, i18n } from './i18n'

describe('applyConsultingContent', () => {
  const consulting = () => (i18n.global.getLocaleMessage('en') as any).consulting

  it('overrides bundled text, replaces arrays and keeps untouched keys', () => {
    const bundledFaq = consulting().faq.items.length
    applyConsultingContent('en', { meta: { title: 'From DB' }, faq: { items: [{ q: 'Only', a: 'One' }] } })
    expect(consulting().meta.title).toBe('From DB')
    expect(consulting().meta.description).toBeTruthy()
    expect(consulting().faq.items).toHaveLength(1)
    expect(bundledFaq).toBeGreaterThan(1)
  })

  it('restores bundled text when content is null', () => {
    applyConsultingContent('en', null)
    expect(consulting().meta.title).not.toBe('From DB')
  })
})
