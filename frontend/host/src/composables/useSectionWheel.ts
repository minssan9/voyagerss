import { onMounted, onUnmounted, type Ref } from 'vue'

/**
 * 휠 한 번 = 섹션 한 칸 이동 (CSS scroll-snap 보완)
 *
 * CSS `scroll-snap-type: y mandatory` 만 쓰면 작은 휠/트랙패드 입력은 원위치로 되돌아간다.
 * 데스크톱에서 휠 제스처 1회를 감지해 다음/이전 섹션으로 이동시키고,
 * 트랙패드 관성 스크롤이 여러 칸을 넘기지 않도록 제스처가 끝날 때까지 잠근다.
 *
 * - Quasar `<q-layout container>` 의 `.scroll` 컨테이너와 일반 `window` 스크롤 모두 지원
 * - 섹션이 화면보다 길면 섹션 끝에 닿을 때까지 기본 스크롤 허용
 * - 첫 섹션 상단·마지막 섹션 하단(푸터 영역)에서는 기본 스크롤 허용
 * - 모바일/낮은 화면/모션 최소화 설정에서는 동작하지 않음
 *
 * 사용 예)
 *   const root = ref<HTMLElement | null>(null)
 *   useSectionWheel(root, '[data-section]')
 */

type ScrollContainer = HTMLElement | Window

export function findScrollContainer(el: HTMLElement | null): ScrollContainer {
  let cur: HTMLElement | null = el?.parentElement ?? null
  while (cur && cur !== document.body && cur !== document.documentElement) {
    const { overflowY } = window.getComputedStyle(cur)
    if (
      overflowY === 'auto' ||
      overflowY === 'scroll' ||
      cur.classList.contains('scroll')
    ) {
      if (cur.scrollHeight > cur.clientHeight + 1 || cur.classList.contains('scroll')) {
        return cur
      }
    }
    cur = cur.parentElement
  }
  return window
}

function getScrollTop(scroller: ScrollContainer): number {
  return scroller === window ? window.scrollY : (scroller as HTMLElement).scrollTop
}

function getViewportHeight(scroller: ScrollContainer): number {
  return scroller === window ? window.innerHeight : (scroller as HTMLElement).clientHeight
}

function getScrollPaddingTop(scroller: ScrollContainer): number {
  const target = scroller === window ? document.documentElement : (scroller as HTMLElement)
  return parseFloat(window.getComputedStyle(target).scrollPaddingTop) || 0
}

function getSectionMetrics(el: HTMLElement, scroller: ScrollContainer): { top: number; bottom: number; height: number } {
  if (scroller === window) {
    const rect = el.getBoundingClientRect()
    const hasRect = rect.height > 0 || rect.top !== 0
    const height = rect.height || el.offsetHeight
    const top = hasRect ? rect.top + window.scrollY : el.offsetTop
    return { top, bottom: top + height, height }
  }
  const container = scroller as HTMLElement
  const elRect = el.getBoundingClientRect()
  const containerRect = container.getBoundingClientRect()
  const hasRect = elRect.height > 0 || containerRect.height > 0
  const height = elRect.height || el.offsetHeight
  const top = hasRect ? elRect.top - containerRect.top + container.scrollTop : el.offsetTop
  return { top, bottom: top + height, height }
}

export function useSectionWheel(
  root: Ref<HTMLElement | null>,
  selector: string,
  options: { lockMs?: number; gapMs?: number } = {},
) {
  const lockMs = options.lockMs ?? 700
  const gapMs = options.gapMs ?? 160
  const ENABLE_QUERY = '(min-width: 901px) and (min-height: 701px) and (prefers-reduced-motion: no-preference)'

  let lockedUntil = 0
  let lastWheelAt = 0
  let lastAbsDelta = 0
  let mql: MediaQueryList | null = null

  const sections = () => Array.from(root.value?.querySelectorAll<HTMLElement>(selector) ?? [])

  function currentIndex(list: HTMLElement[], scroller: ScrollContainer): number {
    const scrollTop = getScrollTop(scroller)
    const viewportHeight = getViewportHeight(scroller)
    const mid = scrollTop + viewportHeight / 2
    let idx = 0
    list.forEach((el, i) => {
      const { top } = getSectionMetrics(el, scroller)
      if (top <= mid) idx = i
    })
    return idx
  }

  function onWheel(e: WheelEvent) {
    if (!mql?.matches || e.ctrlKey || e.deltaY === 0 || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return
    // 메뉴 패널 등 자체 스크롤 영역은 제외
    if ((e.target as Element | null)?.closest?.('[data-wheel-ignore]')) return

    const list = sections()
    if (!list.length) return

    const scroller = findScrollContainer(root.value)
    const scrollTop = getScrollTop(scroller)
    const viewportHeight = getViewportHeight(scroller)
    const scrollPaddingTop = getScrollPaddingTop(scroller)

    const idx = currentIndex(list, scroller)
    const cur = list[idx]
    const dir = e.deltaY > 0 ? 1 : -1

    const { top, bottom } = getSectionMetrics(cur, scroller)
    const viewTop = scrollTop + scrollPaddingTop
    const viewBottom = scrollTop + viewportHeight

    // 화면보다 긴 섹션: 내부 스크롤 우선
    if (dir > 0 && viewBottom < bottom - 2) return
    if (dir < 0 && viewTop > top + 2) return

    const nextIdx = idx + dir
    // 첫 섹션 위나 마지막 섹션 아래(푸터 영역)는 기본 스크롤 허용
    if (nextIdx < 0 || nextIdx >= list.length) return

    const now = performance.now()
    const absDelta = Math.abs(e.deltaY)
    const isNewGesture = now - lastWheelAt > gapMs || absDelta >= lastAbsDelta
    lastWheelAt = now
    lastAbsDelta = absDelta

    e.preventDefault()
    if (now < lockedUntil || !isNewGesture) return

    const next = list[nextIdx]
    const nextMetrics = getSectionMetrics(next, scroller)
    const targetTop =
      dir > 0
        ? Math.max(0, nextMetrics.top - scrollPaddingTop)
        : Math.max(0, nextMetrics.bottom - viewportHeight)

    lockedUntil = now + lockMs
    scroller.scrollTo({ top: targetTop, behavior: 'smooth' })
  }

  onMounted(() => {
    mql = window.matchMedia(ENABLE_QUERY)
    window.addEventListener('wheel', onWheel, { passive: false })
  })

  onUnmounted(() => {
    window.removeEventListener('wheel', onWheel)
  })
}
