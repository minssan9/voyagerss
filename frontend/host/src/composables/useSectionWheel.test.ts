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

  it('scrolls the Quasar .q-layout-container .scroll ancestor instead of window', () => {
    const windowScrollTo = vi.fn()
    vi.stubGlobal('scrollTo', windowScrollTo)

    const container = document.createElement('div')
    container.className = 'q-layout-container'
    const abs = document.createElement('div')
    abs.className = 'absolute-full'
    const scroller = document.createElement('div')
    scroller.className = 'scroll'
    scroller.style.overflowY = 'auto'
    scroller.style.scrollPaddingTop = '60px'
    const scrollerScrollTo = vi.fn()
    scroller.scrollTo = scrollerScrollTo

    Object.defineProperty(scroller, 'clientHeight', { value: 900, configurable: true })
    Object.defineProperty(scroller, 'scrollHeight', { value: 2640, configurable: true })
    let currentScrollTop = 0
    Object.defineProperty(scroller, 'scrollTop', {
      get: () => currentScrollTop,
      set: (v: number) => { currentScrollTop = v },
      configurable: true,
    })
    vi.spyOn(scroller, 'getBoundingClientRect').mockReturnValue(createSectionRect(0, 900))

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
          <section data-section id="s0">One</section>
          <section data-section id="s1">Two</section>
          <section data-section id="s2">Three</section>
        </div>
      `,
    })

    const wrapper = mount(Harness, { attachTo: scroller })
    const s0 = wrapper.find('#s0').element as HTMLElement
    const s1 = wrapper.find('#s1').element as HTMLElement
    const s2 = wrapper.find('#s2').element as HTMLElement

    vi.spyOn(s0, 'getBoundingClientRect').mockImplementation(() => createSectionRect(60 - currentScrollTop, 840))
    vi.spyOn(s1, 'getBoundingClientRect').mockImplementation(() => createSectionRect(900 - currentScrollTop, 840))
    vi.spyOn(s2, 'getBoundingClientRect').mockImplementation(() => createSectionRect(1740 - currentScrollTop, 840))

    // Wheel down from section 0 -> scrolls scroller (not window) to section 1 (900 - 60 = 840)
    const wheelDown = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })
    s0.dispatchEvent(wheelDown)

    expect(wheelDown.defaultPrevented).toBe(true)
    expect(windowScrollTo).not.toHaveBeenCalled()
    expect(scrollerScrollTo).toHaveBeenCalledWith({ top: 840, behavior: 'smooth' })

    // Simulate scroll reached last section, then wheel down toward footer -> must NOT block native scroll
    currentScrollTop = 1680
    perfNow += 1000
    const wheelPastLast = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })
    s2.dispatchEvent(wheelPastLast)
    expect(wheelPastLast.defaultPrevented).toBe(false)

    // Wheel up from last section -> scrolls back up to section 1
    perfNow += 1000
    const wheelUp = new WheelEvent('wheel', { deltaY: -120, cancelable: true, bubbles: true })
    s2.dispatchEvent(wheelUp)
    expect(wheelUp.defaultPrevented).toBe(true)
    expect(scrollerScrollTo).toHaveBeenLastCalledWith({ top: 840, behavior: 'smooth' })

    wrapper.unmount()
  })

  it('ignores wheel events inside [data-wheel-ignore] overlays such as RightDrawer', () => {
    const scroller = document.createElement('div')
    scroller.className = 'scroll'
    scroller.style.overflowY = 'auto'
    const scrollerScrollTo = vi.fn()
    scroller.scrollTo = scrollerScrollTo
    Object.defineProperty(scroller, 'clientHeight', { value: 900, configurable: true })
    Object.defineProperty(scroller, 'scrollHeight', { value: 2000, configurable: true })
    document.body.appendChild(scroller)

    const Harness = defineComponent({
      setup() {
        const pageRef = ref<HTMLElement | null>(null)
        useSectionWheel(pageRef, '[data-section]')
        return { pageRef }
      },
      template: `
        <div ref="pageRef">
          <div data-wheel-ignore><div class="drawer-inner">Drawer</div></div>
          <section data-section id="s0">One</section>
          <section data-section id="s1">Two</section>
        </div>
      `,
    })

    const wrapper = mount(Harness, { attachTo: scroller })
    const drawerInner = wrapper.find('.drawer-inner').element as HTMLElement

    const wheelInDrawer = new WheelEvent('wheel', { deltaY: 120, cancelable: true, bubbles: true })
    drawerInner.dispatchEvent(wheelInDrawer)

    expect(wheelInDrawer.defaultPrevented).toBe(false)
    expect(scrollerScrollTo).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
