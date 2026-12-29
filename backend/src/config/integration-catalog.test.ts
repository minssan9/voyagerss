import { getUnifiedCatalog, INTEGRATION_MANAGED_KEYS, keysForIntegrationTab } from './integration-catalog';

describe('integration-catalog', () => {
  it('includes AIPR keys in unified catalog', () => {
    const keys = new Set(getUnifiedCatalog().map((item) => item.key));
    expect(keys.has('GITHUB_APP_ID')).toBe(true);
    expect(keys.has('ANTHROPIC_API_KEY')).toBe(true);
    expect(keys.has('VISION_CAM_BASE_URL')).toBe(true);
  });

  it('covers every integration-managed key in a tab', () => {
    const tabbed = new Set<string>([
      ...keysForIntegrationTab('global'),
      ...keysForIntegrationTab('aipr'),
      ...keysForIntegrationTab('vision'),
      ...keysForIntegrationTab('collection'),
    ]);
    for (const key of INTEGRATION_MANAGED_KEYS) {
      expect(tabbed.has(key)).toBe(true);
    }
  });
});