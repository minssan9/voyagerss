import { onMounted, onUnmounted, type Ref } from 'vue'

/**
 * 휠 한 번(제스처 1회) = 섹션 한 칸 이동
 *
 * 데스크톱에서 휠 또는 macOS 트랙패드/매직마우스 관성 스크롤 1회를 감지해
 * 다음/이전 섹션으로 정확히 1칸만 이동시킨다.
 *
 * - Quasar `<q-layout container>` 의 `.scroll` 컨테이너와 일반 `window` 스크롤 모두 지원
 * - 제스처가 시작되어 1칸 이동한 뒤에는 관성 이벤트가 1초 넘게 이어져도
 *   연속 이벤트 간격이 `gapMs` 이내인 동안 추가 이동을 완전히 차단 (2섹션 건너뜀 방지)
 * - 섹션이 화면보다 충분히 길면(`INTERNAL_SCROLL_TOLERANCE` 초과) 내부 스크롤 우선,
 *   내부 스크롤 제스처 도중 다음 섹션으로 연쇄 점프하지 않음
 * - 첫 섹션 상단·마지막 섹션 하단(푸터 영역)에서는 기본 스크롤 허용
 * - 모바일/낮은 화면/모션 최소화 설정에서는 동작하지 않음
 *
 * 사용 예)
 *   const root = ref<HTMLElement | null>(null)
 *   useSectionWheel(root, '[data-section]')
 */

type ScrollContainer = HTMLElement | Window

// 폰트 메트릭·패딩 차이로 몇 px만 넘치는 섹션은 단일 화면 섹션으로 취급
const INTERNAL_SCROLL_TOLERANCE = 24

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
  const lockMs = options.lockMs ?? 650
  const gapMs = options.gapMs ?? 180
  const ENABLE_QUERY = '(min-width: 901px) and (min-height: 701px) and (prefers-reduced-motion: no-preference)'

  let lockedUntil = 0
  let lastWheelAt = -Infinity
  let gestureActive = false
  let gestureConsumed = false
  let gestureNative = false
  let gestureDir = 0
  let gestureTimer: ReturnType<typeof setTimeout> | null = null
  let mql: MediaQueryList | null = null

  const sections = () => Array.from(root.value?.querySelectorAll<HTMLElement>(selector) ?? [])

  function resetGesture() {
    gestureActive = false
    gestureConsumed = false
    gestureNative = false
    gestureDir = 0
  }

  function scheduleGestureReset() {
    if (gestureTimer !== null) clearTimeout(gestureTimer)
    gestureTimer = setTimeout(() => {
      gestureTimer = null
      resetGesture()
    }, gapMs)
  }

  function currentIndex(list: HTMLElement[], scroller: ScrollContainer): number {
    const scrollTop = getScrollTop(scroller)
    const viewportHeight = getViewportHeight(scroller)
    const scrollPaddingTop = getScrollPaddingTop(scroller)
    const mid = scrollTop + scrollPaddingTop + (viewportHeight - scrollPaddingTop) / 2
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

    const now = performance.now()
    const dir = e.deltaY > 0 ? 1 : -1
    const isNewGesture = !gestureActive || now - lastWheelAt > gapMs || dir !== gestureDir

    if (isNewGesture) {
      gestureActive = true
      gestureConsumed = false
      gestureNative = false
      gestureDir = dir
    }
    lastWheelAt = now
    scheduleGestureReset()

    const scroller = findScrollContainer(root.value)
    const scrollTop = getScrollTop(scroller)
    const viewportHeight = getViewportHeight(scroller)
    const scrollPaddingTop = getScrollPaddingTop(scroller)

    const idx = currentIndex(list, scroller)
    const cur = list[idx]
    const nextIdx = idx + dir

    // 이미 이번 제스처에서 1칸 이동했거나 애니메이션 잠금 중이면 관성 꼬리를 모두 차단
    if (gestureConsumed || now < lockedUntil) {
      e.preventDefault()
      return
    }

    // 첫 섹션 위나 마지막 섹션 아래(푸터 영역)는 기본 스크롤 허용
    if (nextIdx < 0 || nextIdx >= list.length) {
      gestureNative = true
      return
    }

    const { top, bottom } = getSectionMetrics(cur, scroller)
    const viewTop = scrollTop + scrollPaddingTop
    const viewBottom = scrollTop + viewportHeight

    // 화면보다 충분히 긴 섹션: 끝까지 내부 스크롤 우선
    const canScrollInsideDown = dir > 0 && viewBottom < bottom - INTERNAL_SCROLL_TOLERANCE
    const canScrollInsideUp = dir < 0 && viewTop > top + INTERNAL_SCROLL_TOLERANCE
    if (canScrollInsideDown || canScrollInsideUp) {
      gestureNative = true
      return
    }

    // 긴 섹션 내부 스크롤 중이던 같은 제스처가 경계에 닿았을 때는 다음 섹션으로 연쇄 점프하지 않음
    if (gestureNative) {
      e.preventDefault()
      gestureConsumed = true
      return
    }

    e.preventDefault()
    gestureConsumed = true
    lockedUntil = now + lockMs

    const next = list[nextIdx]
    const nextMetrics = getSectionMetrics(next, scroller)
    const visibleHeight = viewportHeight - scrollPaddingTop
    const isNextTall = nextMetrics.height > visibleHeight + INTERNAL_SCROLL_TOLERANCE

    let targetTop: number
    if (nextIdx === 0 && dir < 0) {
      targetTop = 0
    } else if (dir > 0 || !isNextTall) {
      targetTop = Math.max(0, nextMetrics.top - scrollPaddingTop)
    } else {
      targetTop = Math.max(0, nextMetrics.bottom - viewportHeight)
    }

    scroller.scrollTo({ top: targetTop, behavior: 'smooth' })
  }

  onMounted(() => {
    mql = window.matchMedia(ENABLE_QUERY)
    window.addEventListener('wheel', onWheel, { passive: false })
  })

  onUnmounted(() => {
    if (gestureTimer !== null) {
      clearTimeout(gestureTimer)
      gestureTimer = null
    }
    window.removeEventListener('wheel', onWheel)
  })
}
