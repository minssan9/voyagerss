import { publicConfigValue, SystemConfigService } from './SystemConfigService';

describe('SystemConfigService catalog', () => {
  const svc = new SystemConfigService();

  it('returns finance and primary_data keys for ingestion admin', () => {
    const items = svc.getCatalog(['finance', 'primary_data']);
    const keys = new Set(items.map((i) => i.key));
    expect(keys.has('DART_API_KEY')).toBe(true);
    expect(keys.has('FRED_API_KEY')).toBe(true);
    expect(keys.has('DATA_GO_KR_SERVICE_KEY')).toBe(true);
    expect(keys.has('PD_INGESTION_ENABLED')).toBe(true);
    expect(items.find((i) => i.key === 'DART_API_KEY')?.isSecret).toBe(true);
  });

  it('exposes the Kakao notification switch as a non-secret workschd key', () => {
    const items = svc.getCatalog(['workschd']);
    const item = items.find((i) => i.key === 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED');
    expect(item).toBeDefined();
    expect(item?.isSecret).toBe(false);
  });

  it('exposes CONSULTING_CONTACT_EMAIL as a non-secret frontend key', () => {
    const items = svc.getCatalog(['frontend']);
    for (const key of ['CONSULTING_CONTACT_EMAIL', 'PADDLE_CLIENT_TOKEN', 'COMPANY_NAME_EN', 'COMPANY_BUSINESS_REG_NO']) {
      const item = items.find((i) => i.key === key);
      expect(item).toBeDefined();
      expect(item?.isSecret).toBe(false);
    }
  });

  it('omits jwt signing secrets from the catalog', () => {
    const keys = new Set(svc.getCatalog().map((i) => i.key));
    expect(keys.has('JWT_SECRET')).toBe(false);
    expect(keys.has('MFA_ENCRYPTION_KEY')).toBe(false);
    expect(keys.has('SMTP_HOST')).toBe(true);
    expect(keys.has('TELEGRAM_BOT_TOKEN')).toBe(true);
  });

  it('masks secrets and keeps SMTP_USER visible', () => {
    expect(publicConfigValue('DART_API_KEY', 'secret')).toBe('********');
    expect(publicConfigValue('SMTP_PASS', 'secret')).toBe('********');
    expect(publicConfigValue('SMTP_USER', 'mail@example.com')).toBe('mail@example.com');
    expect(publicConfigValue('SMTP_HOST', 'smtp.gmail.com')).toBe('smtp.gmail.com');
  });
});
