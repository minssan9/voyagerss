import service from '@/api/common/axios-voyagerss.js'

export type NotifyChannelName = 'EMAIL' | 'SLACK' | 'TELEGRAM' | 'WORKSCHD'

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

export async function getPushPublicKey(): Promise<{ publicKey: string | null }> {
  const res = await service.get('/notify/push/public-key')
  return res.data
}

export async function subscribePush(subscription: PushSubscriptionJSON): Promise<void> {
  await service.post('/notify/push/subscribe', { subscription })
}

export async function unsubscribePush(endpoint: string): Promise<void> {
  await service.delete('/notify/push/subscribe', { data: { endpoint } })
}

export async function startTelegramLink(channel?: NotifyChannelName): Promise<{ url: string; expiresAt: string }> {
  const res = await service.post('/notify/telegram/link', channel ? { channel } : {})
  return res.data
}
