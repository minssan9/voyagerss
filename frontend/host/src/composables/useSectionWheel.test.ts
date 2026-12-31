import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, ref } from 'vue'
import { useSectionWheel } from './useSectionWheel'

function mockMatchMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches,
      media: '',
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  )
}

function createSectionRect(top: number, height: number): DOMRect {
  return {
    x: 0,
    y: top,
    top,
    bottom: top + height,
    left: 0,
    right: 1440,
    width: 1440,
    height,
    toJSON: () => ({}),
  } as DOMRect
}

function mountContainerHarness(sectionHeights: number[], headerHeight = 60, viewportHeight = 900) {
  const container = document.createElement('div')
  container.className = 'q-layout-container'
  const abs = document.createElement('div')
  abs.className = 'absolute-full'
  const scroller = document.createElement('div')
  scroller.className = 'scroll'
  scroller.style.overflowY = 'auto'
  scroller.style.scrollPaddingTop = `${headerHeight}px`

  const totalHeight = headerHeight + sectionHeights.reduce((a, b) => a + b, 0) + 120
  Object.defineProperty(scroller, 'clientHeight', { value: viewportHeight, configurable: true })
  Object.defineProperty(scroller, 'scrollHeight', { value: totalHeight, configurable: true })

  let currentScrollTop = 0
  Object.defineProperty(scroller, 'scrollTop', {
    get: () => currentScrollTop,
    set: (v: number) => { currentScrollTop = v },
    configurable: true,
  })
  const scrollerScrollTo = vi.fn((opts: ScrollToOptions | number, y?: number) => {
    const nextTop = typeof opts === 'number' ? (y ?? 0) : (opts.top ?? 0)
    currentScrollTop = nextTop
  })
  scroller.scrollTo = scrollerScrollTo as any
  vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(createSectionRect(0, viewportHeight))

  abs.appendChild(scroller)
  container.appendChild(abs)
  document.body.appendChild(container)

  const Harness = defineComponent({
    setup() {
      const pageRef = ref<HTMLElement | null>(null)
      useSectionWheel(pageRef, '[data-section]')
      return { pageRef }
    },
    template: `
      <div ref="pageRef" class="cl-page">
        <div data-wheel-ignore><div class="drawer-inner">Drawer</div></div>
        ${sectionHeights.map((_, i) => `<section data-section id="s${i}">Section ${i}</section>`).join('')}
      </div>
    `,
  })

  const wrapper = mount(Harness, { attachTo: scroller })
  const sectionEls = sectionHeights.map((_, i) => wrapper.find(`#s${i}`).element as HTMLElement)

  let offset = headerHeight
  sectionEls.forEach((el, i) => {
    const topAbs = offset
    const h = sectionHeights[i]
    offset += h
    vi.spyOn(el, 'getBoundingClientRect').mockImplementation(() => createSectionRect(topAbs - currentScrollTop, h))
  })

  return {
    wrapper,
    scroller,
    sectionEls,
    scrollerScrollTo,
    getScrollTop: () => currentScrollTop,
    setScrollTop: (v: number) => { currentScrollTop = v },
  }
}

describe('useSectionWheel', () => {
  let perfNow = 1000

  beforeEach(() => {
    perfNow = 1000
    vi.spyOn(performance, 'now').mockImplementation(() => perfNow)
    mockMatchMedia(true)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('advances exactly 1 section per discrete wheel tick (0 -> 1 -> 2) and scrolls back up 1 at a time', () => {
    const windowScrollTo = vi.fn()
    vi.stubGlobal('scrollTo', windowScrollTo)

    // Includes slight height variations (+2px, +10px) like real rendered sections
    const { wrapper, sectionEls, scrollerScrollTo, getScrollTop } = mountContainerHarness([840, 842, 850, 840])

    // Tick 1: 0 -> 1
    const w1 = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })
    sectionEls[0].dispatchEvent(w1)
    expect(w1.defaultPrevented).toBe(true)
    expect(windowScrollTo).not.toHaveBeenCalled()
    expect(scrollerScrollTo).toHaveBeenCalledTimes(1)
    expect(getScrollTop()).toBe(840)

    // Tick 2 (new gesture after lock + gap): 1 -> 2 (no 2px stub pause)
    perfNow += 900
    const w2 = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })
    sectionEls[1].dispatchEvent(w2)
    expect(w2.defaultPrevented).toBe(true)
    expect(scrollerScrollTo).toHaveBeenCalledTimes(2)
    expect(getScrollTop()).toBe(1682)

    // Tick 3: 2 -> 3
    perfNow += 900
    const w3 = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })
    sectionEls[2].dispatchEvent(w3)
    expect(scrollerScrollTo).toHaveBeenCalledTimes(3)
    expect(getScrollTop()).toBe(2532)

    // Reverse up one section at a time: 3 -> 2 -> 1 -> 0
    perfNow += 900
    sectionEls[3].dispatchEvent(new WheelEvent('wheel', { deltaY: -120, cancelable: true, bubbles: true }))
    expect(getScrollTop()).toBe(1682)

    perfNow += 900
    sectionEls[2].dispatchEvent(new WheelEvent('wheel', { deltaY: -120, cancelable: true, bubbles: true }))
    expect(getScrollTop()).toBe(840)

    perfNow += 900
    sectionEls[1].dispatchEvent(new WheelEvent('wheel', { deltaY: -120, cancelable: true, bubbles: true }))
    expect(getScrollTop()).toBe(0)

    wrapper.unmount()
  })

  it('advances only 1 section during a prolonged macOS inertia burst (>1.2s with flat/noisy tail)', () => {
    const { wrapper, sectionEls, scrollerScrollTo, getScrollTop } = mountContainerHarness([840, 842, 850, 840])

    // Realistic macOS trackpad / Magic Mouse inertia burst: 28 events over 1,260ms
    // including repeated 2, 2, 1, 1 tail events well past lockMs (650ms)
    const inertiaDeltas = [
      18, 45, 95, 140, 160, 130, 100, 75, 55, 40, 28, 20, 14, 10,
      7, 5, 4, 3, 2, 2, 2, 1, 1, 2, 1, 1, 1, 1,
    ]
    for (const deltaY of inertiaDeltas) {
      const ev = new WheelEvent('wheel', { deltaY, cancelable: true, bubbles: true })
      sectionEls[0].dispatchEvent(ev)
      expect(ev.defaultPrevented).toBe(true)
      perfNow += 45
    }

    // Must have jumped ONLY once (section 0 -> section 1), never skipped to section 2
    expect(scrollerScrollTo).toHaveBeenCalledTimes(1)
    expect(getScrollTop()).toBe(840)

    // After quiet gap > 180ms, a fresh inertia burst advances cleanly to section 2 (and still only 1 jump)
    perfNow += 250
    for (const deltaY of inertiaDeltas) {
      sectionEls[1].dispatchEvent(new WheelEvent('wheel', { deltaY, cancelable: true, bubbles: true }))
      perfNow += 45
    }
    expect(scrollerScrollTo).toHaveBeenCalledTimes(2)
    expect(getScrollTop()).toBe(1682)

    wrapper.unmount()
  })

  it('allows native scroll at top/bottom boundaries (footer pass-through) and inside tall sections without double-jumping', () => {
    const { wrapper, sectionEls, scrollerScrollTo, setScrollTop, getScrollTop } = mountContainerHarness([840, 1100, 840])

    // First section scrolling UP -> native pass-through (not prevented)
    const wheelTopUp = new WheelEvent('wheel', { deltaY: -120, cancelable: true, bubbles: true })
    sectionEls[0].dispatchEvent(wheelTopUp)
    expect(wheelTopUp.defaultPrevented).toBe(false)

    // Move to tall middle section (height 1100 > 840 + 24)
    setScrollTop(840)
    perfNow += 900
    const wheelInsideTall = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })
    sectionEls[1].dispatchEvent(wheelInsideTall)
    expect(wheelInsideTall.defaultPrevented).toBe(false)
    expect(scrollerScrollTo).not.toHaveBeenCalled()

    // Same gesture reaches bottom of tall section -> must NOT chain-jump into section 2 during same burst
    setScrollTop(1100)
    perfNow += 40
    const wheelHitBottomSameBurst = new WheelEvent('wheel', { deltaY: 80, cancelable: true, bubbles: true })
    sectionEls[1].dispatchEvent(wheelHitBottomSameBurst)
    expect(wheelHitBottomSameBurst.defaultPrevented).toBe(true)
    expect(scrollerScrollTo).not.toHaveBeenCalled()

    // Next distinct gesture after gap -> advances cleanly from tall section 1 to section 2
    perfNow += 300
    sectionEls[1].dispatchEvent(new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true }))
    expect(scrollerScrollTo).toHaveBeenCalledTimes(1)
    expect(getScrollTop()).toBe(1940)

    // Last section scrolling DOWN toward footer -> native pass-through (not prevented)
    perfNow += 900
    const wheelToFooter = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })
    sectionEls[2].dispatchEvent(wheelToFooter)
    expect(wheelToFooter.defaultPrevented).toBe(false)

    wrapper.unmount()
  })

  it('ignores wheel events inside [data-wheel-ignore] overlays such as RightDrawer', () => {
    const { wrapper, scrollerScrollTo } = mountContainerHarness([840, 840])
    const drawerInner = wrapper.find('.drawer-inner').element as HTMLElement

    const wheelInDrawer = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })
    drawerInner.dispatchEvent(wheelInDrawer)

    expect(wheelInDrawer.defaultPrevented).toBe(false)
    expect(scrollerScrollTo).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
