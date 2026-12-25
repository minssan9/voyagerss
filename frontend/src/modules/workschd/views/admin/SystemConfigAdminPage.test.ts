import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { Quasar } from 'quasar';
import SystemConfigAdminPage from './SystemConfigAdminPage.vue';

vi.mock('@/modules/workschd/api/api-system-config', () => ({
  ensureConfigCatalog: vi.fn().mockResolvedValue(0),
  fetchConfigCatalog: vi.fn().mockResolvedValue([
    { key: 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED', category: 'workschd', description: null, isSecret: false },
  ]),
  fetchConfigValue: vi.fn().mockResolvedValue({ value: '' }),
  reloadSystemConfig: vi.fn(),
  saveConfigValue: vi.fn(),
  fetchIntegrations: vi.fn().mockResolvedValue([]),
  testIntegration: vi.fn(),
}));

vi.mock('@/modules/workschd/components/WorkschdPage.vue', () => ({
  default: { name: 'WorkschdPage', template: '<div><slot name="actions" /><slot name="toolbar" /><slot /></div>' },
}));

vi.mock('@/modules/workschd/components/admin/ApiKeyAcquisitionGuide.vue', () => ({
  default: { name: 'ApiKeyAcquisitionGuide', template: '<div />' },
}));

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { value: 'ko' },
  }),
}));

describe('SystemConfigAdminPage Kakao switch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defaults the Kakao notification switch to off', async () => {
    const wrapper = mount(SystemConfigAdminPage, {
      global: {
        plugins: [[Quasar, {}]],
        stubs: {
          'q-btn': true,
          'q-banner': true,
          'q-card': { template: '<div><slot /></div>' },
          'q-card-section': { template: '<div><slot /></div>' },
          'q-separator': true,
          'q-input': true,
          'q-toggle': {
            props: ['modelValue'],
            template: '<input class="kakao-toggle" type="checkbox" :checked="modelValue" />',
          },
        },
      },
    });

    await flushPromises();
    const toggle = wrapper.get('[data-testid="config-kakao-notifications"]');
    expect((toggle.element as HTMLInputElement).checked).toBe(false);
  });
});
