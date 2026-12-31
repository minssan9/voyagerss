import { describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ServiceLanding from './ServiceLanding.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}))

vi.mock('@/components/landing/ConsultingFooter.vue', () => ({
  default: { name: 'ConsultingFooter', template: '<footer class="consulting-footer-stub" />' },
}))

describe('ServiceLanding.vue', () => {
  it('renders funeralHub and sangjo pitch sections', () => {
    const wrapper = mount(ServiceLanding, {
      global: {
        stubs: {
          RouterLink: {
            props: ['to'],
            template: '<a :href="typeof to === \'string\' ? to : \'#\'"><slot /></a>',
          },
        },
      },
    })

    expect(wrapper.find('[data-testid=service-landing-funeralHub]').exists()).toBe(true)
    expect(wrapper.find('[data-testid=service-landing-sangjo]').exists()).toBe(true)
    expect(wrapper.find('[data-testid=service-landing-hook]').text()).toBe('serviceLanding.funeralHub.hook')
    expect(wrapper.find('[data-testid=service-landing-sangjo-hook]').text()).toBe('serviceLanding.sangjo.hook')
    expect(wrapper.text()).toContain('serviceLanding.funeralHub.title')
    expect(wrapper.text()).toContain('serviceLanding.sangjo.title')
  })
})