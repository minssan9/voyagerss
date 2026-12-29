import { onMounted, onUnmounted, ref, type Ref } from 'vue'

const DRAG_THRESHOLD_PX = 6

export interface ViewportDragState {
  x: number
  y: number
}

export function parseStoredPosition(raw: string | null): ViewportDragState | null {
  if (!raw) return null
  try {
    const data = JSON.parse(raw) as ViewportDragState
    if (typeof data.x === 'number' && typeof data.y === 'number') return data
  } catch {
    return null
  }
  return null
}

export function clampToViewport(
  x: number,
  y: number,
  width: number,
  height: number,
): ViewportDragState {
  const maxX = Math.max(0, window.innerWidth - width)
  const maxY = Math.max(0, window.innerHeight - height)
  return {
    x: Math.min(maxX, Math.max(0, x)),
    y: Math.min(maxY, Math.max(0, y)),
  }
}

export function useViewportDraggable(options: {
  storageKey: string
  getSize: () => { width: number; height: number }
  enabled: Ref<boolean>
}) {
  const position = ref<ViewportDragState | null>(null)
  let dragging = false
  let moved = false
  let startX = 0
  let startY = 0
  let originX = 0
  let originY = 0

  function applyDefault() {
    const { width, height } = options.getSize()
    position.value = clampToViewport(window.innerWidth - width - 18, window.innerHeight - height - 18, width, height)
  }

  function loadPosition() {
    const stored = parseStoredPosition(localStorage.getItem(options.storageKey))
    const { width, height } = options.getSize()
    position.value = stored ? clampToViewport(stored.x, stored.y, width, height) : null
    if (!position.value) applyDefault()
  }

  function persist() {
    if (position.value) {
      localStorage.setItem(options.storageKey, JSON.stringify(position.value))
    }
  }

  function onPointerDown(event: PointerEvent) {
    if (!options.enabled.value || event.button !== 0) return
    const target = event.currentTarget as HTMLElement | null
    target?.setPointerCapture?.(event.pointerId)
    dragging = true
    moved = false
    startX = event.clientX
    startY = event.clientY
    const { width, height } = options.getSize()
    const current = position.value ?? clampToViewport(0, 0, width, height)
    originX = current.x
    originY = current.y
  }

  function onPointerMove(event: PointerEvent) {
    if (!dragging) return
    const dx = event.clientX - startX
    const dy = event.clientY - startY
    if (!moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return
    moved = true
    const { width, height } = options.getSize()
    position.value = clampToViewport(originX + dx, originY + dy, width, height)
  }

  function finishPointer(event: PointerEvent) {
    if (!dragging) return
    dragging = false
    const target = event.currentTarget as HTMLElement | null
    target?.releasePointerCapture?.(event.pointerId)
    if (moved) persist()
    return moved
  }

  function onResize() {
    if (!position.value) return
    const { width, height } = options.getSize()
    position.value = clampToViewport(position.value.x, position.value.y, width, height)
  }

  onMounted(() => {
    loadPosition()
    window.addEventListener('resize', onResize)
  })

  onUnmounted(() => {
    window.removeEventListener('resize', onResize)
  })

  return {
    position,
    loadPosition,
    onPointerDown,
    onPointerMove,
    finishPointer,
    moved: () => moved,
    resetMoved: () => {
      moved = false
    },
  }
}