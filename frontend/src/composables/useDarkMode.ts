import { computed } from 'vue'
import { useQuasar } from 'quasar'

export const STORAGE_KEY_DARK = 'voy-dark'

/** 라이트/다크 전환 + 선택 저장 (main.ts 가 초기값으로 읽음) */
export function useDarkMode() {
  const $q = useQuasar()
  const isDark = computed(() => $q.dark.isActive)
  function toggleDark() {
    const next = !$q.dark.isActive
    $q.dark.set(next)
    localStorage.setItem(STORAGE_KEY_DARK, String(next))
  }
  return { isDark, toggleDark }
}
