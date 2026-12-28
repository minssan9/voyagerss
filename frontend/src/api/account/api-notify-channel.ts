import service from '@/api/common/axios-voyagerss.js'

export type NotifyChannelName = 'EMAIL' | 'SLACK' | 'TELEGRAM'

export interface NotifyChannelView {
  channel: NotifyChannelName
  enabled: boolean
  verified: boolean
  linked: boolean
  targetMasked: string | null
}

export async function listNotifyChannels(): Promise<NotifyChannelView[]> {
  const res = await service.get('/notify/channels')
  return res.data
}

export async function saveNotifyChannel(
  channel: NotifyChannelName,
  body: { enabled?: boolean; target?: string },
): Promise<NotifyChannelView[]> {
  const res = await service.put(`/notify/channels/${channel}`, body)
  return res.data
}

export async function unlinkNotifyChannel(channel: NotifyChannelName): Promise<NotifyChannelView[]> {
  const res = await service.delete(`/notify/channels/${channel}`)
  return res.data
}

export async function testNotifyChannel(channel: NotifyChannelName): Promise<{ ok: boolean }> {
  const res = await service.post(`/notify/channels/${channel}/test`)
  return res.data
}

export async function startTelegramLink(): Promise<{ url: string; expiresAt: string }> {
  const res = await service.post('/notify/telegram/link')
  return res.data
}
