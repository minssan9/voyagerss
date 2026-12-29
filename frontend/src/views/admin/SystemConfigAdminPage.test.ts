import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { Quasar } from 'quasar';
import { fetchConfigBatchValues } from '@/modules/workschd/api/api-system-config';
import WorkschdSettings from '@/modules/workschd/views/admin/WorkschdSettings.vue';

vi.mock('@/modules/workschd/api/api-system-config', () => ({
  fetchConfigCatalog: vi.fn().mockResolvedValue([
    { key: 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED', category: 'workschd', description: null, isSecret: false },
  ]),
  fetchConfigBatchValues: vi.fn().mockResolvedValue([
    { key: 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED', value: '', secretConfigured: false },
  ]),
  fetchConfigValue: vi.fn().mockResolvedValue({ value: '' }),
  reloadSystemConfig: vi.fn(),
  saveConfigValue: vi.fn(),
}));

vi.mock('@/modules/workschd/components/WorkschdPage.vue', () => ({
  default: { name: 'WorkschdPage', template: '<div><slot name="actions" /><slot name="toolbar" /><slot /></div>' },
}));

vi.mock('@/modules/workschd/components/admin/ApiKeyAcquisitionGuide.vue', () => ({
  default: { name: 'ApiKeyAcquisitionGuide', template: '<div />' },
}));

vi.mock('@/modules/workschd/config/api-key-acquisition-guides', () => ({
  guideForConfigKey: () => undefined,
}));

vi.mock('@/api/common/axios-voyagerss', () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: { isRunning: false } }),
    post: vi.fn().mockResolvedValue({ data: { success: true } }),
  },
}));

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
    locale: { value: 'ko' },
  }),
  createI18n: () => ({
    global: { t: (key: string) => key, locale: { value: 'ko' } },
    install: () => {},
  }),
}));

describe('WorkschdSettings Kakao switch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('defaults the Kakao notification switch to off', async () => {
    const wrapper = mount(WorkschdSettings, {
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
    expect(fetchConfigBatchValues).toHaveBeenCalledWith(['WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED', 'WORKSCHD_SCRAPER_ENABLED', 'WORKSCHD_SCRAPER_CRON', 'WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON']);
  });
});
