import { ref, computed, onMounted, onUnmounted } from 'vue'

export const STORAGE_KEY_TEXT_SIZE = 'voy-text-size'

export const TEXT_SIZE_LEVELS = [1, 1.15, 1.3] as const
export type TextSizeLevel = (typeof TEXT_SIZE_LEVELS)[number]

export function isTextSizeLevel(value: number): value is TextSizeLevel {
  return (TEXT_SIZE_LEVELS as readonly number[]).includes(value)
}

export function readStoredTextSize(): TextSizeLevel {
  const raw = localStorage.getItem(STORAGE_KEY_TEXT_SIZE)
  if (!raw) return 1
  const n = parseFloat(raw)
  return isTextSizeLevel(n) ? n : 1
}

export function applyTextSizeZoom(level: TextSizeLevel) {
  document.documentElement.style.setProperty('--voy-text-zoom', String(level))
}

export function initTextSize() {
  applyTextSizeZoom(readStoredTextSize())
}

export function useTextSize() {
  const level = ref<TextSizeLevel>(readStoredTextSize())
  const menuOptions = computed(() =>
    [
      { key: 1 as TextSizeLevel, labelKey: 'common.textSize.normal' },
      { key: 1.15 as TextSizeLevel, labelKey: 'common.textSize.large' },
      { key: 1.3 as TextSizeLevel, labelKey: 'common.textSize.extraLarge' },
    ],
  )

  function setLevel(next: TextSizeLevel) {
    level.value = next
    localStorage.setItem(STORAGE_KEY_TEXT_SIZE, String(next))
    applyTextSizeZoom(next)
  }

  function onKeydown(e: KeyboardEvent) {
    if (!e.altKey) return
    if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      e.preventDefault()
      const idx = TEXT_SIZE_LEVELS.indexOf(level.value)
      if (idx < TEXT_SIZE_LEVELS.length - 1) setLevel(TEXT_SIZE_LEVELS[idx + 1])
    } else if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      e.preventDefault()
      const idx = TEXT_SIZE_LEVELS.indexOf(level.value)
      if (idx > 0) setLevel(TEXT_SIZE_LEVELS[idx - 1])
    } else if (e.code === 'Digit0' || e.code === 'Numpad0') {
      e.preventDefault()
      setLevel(1)
    }
  }

  onMounted(() => {
    window.addEventListener('keydown', onKeydown)
  })
  onUnmounted(() => {
    window.removeEventListener('keydown', onKeydown)
  })

  return { level, setLevel, menuOptions }
}
