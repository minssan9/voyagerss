export type ConfigScope = 'platform' | 'workschd' | 'aviation' | 'aipr';

const WORKSCHD_CATEGORIES = new Set(['workschd', 'scraper']);
const AIPR_KEYS = new Set([
  'CONSULTING_CONTACT_EMAIL',
  'COMPANY_NAME_EN',
  'COMPANY_CEO_EN',
  'COMPANY_BUSINESS_REG_NO',
  'COMPANY_ADDRESS_EN',
  'COMPANY_PHONE',
]);

export function configScope(key: string, category: string): ConfigScope {
  if (WORKSCHD_CATEGORIES.has(category) || key.startsWith('WORKSCHD_')) return 'workschd';
  if (key === 'BASE_PATH') return 'aviation';
  if (AIPR_KEYS.has(key)) return 'aipr';
  return 'platform';
}

export function isHiddenConfigKey(key: string): boolean {
  return key === 'MFA_ENCRYPTION_KEY' || key === 'JWT_SECRET' || key === 'JWT_ACCESS_SECRET' || key === 'JWT_REFRESH_SECRET';
}
