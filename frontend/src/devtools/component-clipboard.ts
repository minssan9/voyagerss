import type { Router } from 'vue-router'
import { Notify } from 'quasar'

type VueInternal = {
  type?: { __file?: string; __name?: string; name?: string }
  parent?: VueInternal | null
  vnode?: { el?: Node | null }
}

function toRepoPath(file: string): string {
  const marker = '/frontend/'
  const index = file.indexOf(marker)
  if (index >= 0) return file.slice(index + 1)
  return file
}

function fileOf(internal: VueInternal | null | undefined): string | undefined {
  const file = internal?.type?.__file
  if (!file || file.includes('node_modules')) return undefined
  return toRepoPath(file)
}

function labelOf(internal: VueInternal | null | undefined): string {
  return fileOf(internal) || internal?.type?.__name || internal?.type?.name || 'unknown'
}

async function copyText(text: string) {
  await navigator.clipboard.writeText(text)
  Notify.create({ type: 'info', message: text, timeout: 2000, position: 'top' })
}

function routeComponentLabel(router: Router): string {
  const matched = router.currentRoute.value.matched
  const leaf = matched[matched.length - 1]
  const instance = leaf?.instances?.default as { $?: VueInternal } | undefined
  const fromInstance = fileOf(instance?.$)
  if (fromInstance) return fromInstance

  const component = leaf?.components?.default as { __file?: string; __name?: string; name?: string } | undefined
  if (component?.__file) return toRepoPath(component.__file)
  const name = leaf?.name
  if (typeof name === 'string' && name) return name
  return component?.__name || component?.name || router.currentRoute.value.path
}

function clickedComponentLabel(target: EventTarget | null): string | undefined {
  const element = target instanceof Element ? target : null
  let current = (element as (Element & { __vueParentComponent?: VueInternal }) | null)?.__vueParentComponent
  while (current) {
    const file = fileOf(current)
    if (file) return file
    current = current.parent
  }
  return undefined
}

function isCopyChord(event: { altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) {
  if (!event.shiftKey || event.metaKey) return false
  return (event.altKey && !event.ctrlKey) || (event.ctrlKey && !event.altKey)
}

export function installComponentClipboard(router: Router) {
  if (!import.meta.env.DEV) return

  const onKeyDown = (event: KeyboardEvent) => {
    if (!isCopyChord(event)) return
    if (event.key.toLowerCase() !== 'c') return
    event.preventDefault()
    void copyText(routeComponentLabel(router))
  }

  const onClick = (event: MouseEvent) => {
    if (!isCopyChord(event)) return
    const label = clickedComponentLabel(event.target)
    if (!label) return
    event.preventDefault()
    event.stopPropagation()
    void copyText(label)
  }

  // macOS 는 Ctrl+클릭에 click 대신 contextmenu 를 보낸다
  const onMouseDown = (event: MouseEvent) => {
    if (isCopyChord(event)) event.preventDefault()
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('mousedown', onMouseDown, true)
  window.addEventListener('click', onClick, true)
  window.addEventListener('contextmenu', onClick, true)

  return () => {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('mousedown', onMouseDown, true)
    window.removeEventListener('click', onClick, true)
    window.removeEventListener('contextmenu', onClick, true)
  }
}
