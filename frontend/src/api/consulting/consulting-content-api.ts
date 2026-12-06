import service from '@/api/common/axios-voyagerss'

export interface ConsultingContentMeta {
  locale: string
  content: Record<string, unknown> | null
  updatedAt: string | null
  updatedBy: string | null
}

export async function fetchContentMeta(locale: string) {
  const { data } = await service.get<ConsultingContentMeta>(`/consulting/content/${locale}/admin`)
  return data
}

export async function saveContent(locale: string, content: Record<string, unknown>) {
  const { data } = await service.put<ConsultingContentMeta>(`/consulting/content/${locale}`, { content })
  return data
}

export async function resetContent(locale: string) {
  await service.delete(`/consulting/content/${locale}`)
}
