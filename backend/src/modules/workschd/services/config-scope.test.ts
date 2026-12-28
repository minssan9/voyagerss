import { configScope, isHiddenConfigKey } from './config-scope';

describe('configScope', () => {
  it('keeps platform keys off module pages', () => {
    expect(configScope('SMTP_HOST', 'smtp')).toBe('platform');
    expect(configScope('DART_API_KEY', 'finance')).toBe('platform');
    expect(configScope('PADDLE_API_KEY', 'payment')).toBe('platform');
  });

  it('assigns module keys to that module', () => {
    expect(configScope('WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED', 'workschd')).toBe('workschd');
    expect(configScope('WORKSCHD_SCRAPER_CRON', 'scraper')).toBe('workschd');
    expect(configScope('BASE_PATH', 'app')).toBe('aviation');
    expect(configScope('COMPANY_PHONE', 'frontend')).toBe('aipr');
    expect(configScope('CONSULTING_CONTACT_EMAIL', 'frontend')).toBe('aipr');
  });

  it('hides signing secrets', () => {
    expect(isHiddenConfigKey('JWT_SECRET')).toBe(true);
    expect(isHiddenConfigKey('SMTP_HOST')).toBe(false);
  });
});
