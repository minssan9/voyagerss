import { isBackgroundJobsEnabled, isConfigCatalogEnsureEnabled } from './background-jobs';

describe('background-jobs flags', () => {
  const env = process.env;

  beforeEach(() => {
    process.env = { ...env };
    delete process.env.BACKGROUND_JOBS_ENABLED;
    delete process.env.CONFIG_CATALOG_ENSURE_ENABLED;
  });

  afterAll(() => {
    process.env = env;
  });

  it('defaults background jobs to enabled', () => {
    expect(isBackgroundJobsEnabled()).toBe(true);
  });

  it('disables background jobs when BACKGROUND_JOBS_ENABLED=false', () => {
    process.env.BACKGROUND_JOBS_ENABLED = 'false';
    expect(isBackgroundJobsEnabled()).toBe(false);
  });

  it('defaults catalog ensure to enabled', () => {
    expect(isConfigCatalogEnsureEnabled()).toBe(true);
  });

  it('disables catalog ensure when CONFIG_CATALOG_ENSURE_ENABLED=false', () => {
    process.env.CONFIG_CATALOG_ENSURE_ENABLED = 'false';
    expect(isConfigCatalogEnsureEnabled()).toBe(false);
  });
});