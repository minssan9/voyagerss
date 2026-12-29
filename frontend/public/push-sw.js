self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = { body: event.data?.text() }
  }
  const title = payload.title || 'Voyagerss'
  const body = payload.body || ''
  const tag = payload.tag || 'workschd'
  const url = payload.url || payload.data?.url
  const options = {
    body,
    tag,
    icon: '/icon-192x192.png',
    data: { url },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const rawUrl = event.notification.data?.url
  if (typeof rawUrl !== 'string' || !rawUrl.startsWith('/') || rawUrl.startsWith('//')) {
    return
  }
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.navigate(rawUrl)
          return client.focus()
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(rawUrl)
      }
      return undefined
    }),
  )
})
