import service from '@/api/common/axios-voyagerss';

export interface ConfigCatalogItem {
  key: string;
  category: string;
  description: string | null;
  isSecret: boolean;
}

export interface ConfigDetail {
  key: string;
  value: string;
  isEncrypted: boolean;
  secretConfigured?: boolean;
  description?: string | null;
  category: string;
  updatedBy?: string | null;
  updatedAt: string;
  createdAt: string;
}

export interface ConfigBatchValue {
  key: string;
  value: string;
  secretConfigured: boolean;
}

export async function fetchConfigCatalog(categories: string[]): Promise<ConfigCatalogItem[]> {
  const qs = categories.length ? `?categories=${encodeURIComponent(categories.join(','))}` : '';
  const res = await service.get<{ data: ConfigCatalogItem[] }>(`/workschd/admin/config/catalog${qs}`);
  return res.data.data;
}

export async function ensureConfigCatalog(categories: string[]): Promise<number> {
  const res = await service.post<{ created: number }>('/workschd/admin/config/ensure-catalog', {
    categories,
  });
  return res.data.created;
}

export async function fetchConfigValue(key: string): Promise<ConfigDetail | null> {
  const res = await service.get<ConfigDetail>(`/workschd/admin/config/${encodeURIComponent(key)}`);
  return res.data;
}

export async function fetchConfigBatchValues(keys: string[]): Promise<ConfigBatchValue[]> {
  if (!keys.length) return [];
  const res = await service.get<{ data: ConfigBatchValue[] }>(
    `/workschd/admin/config/batch-values?keys=${encodeURIComponent(keys.join(','))}`,
  );
  return res.data.data;
}

export async function saveConfigValue(
  key: string,
  payload: { value: string; description?: string; category?: string; isEncrypted?: boolean },
): Promise<void> {
  await service.put(`/workschd/admin/config/${encodeURIComponent(key)}`, payload);
}

export async function reloadSystemConfig(): Promise<void> {
  await service.post('/workschd/admin/config/reload');
}

export interface IntegrationStatus {
  id: string;
  configured: boolean;
  source: 'db' | 'env' | 'mixed';
}

export interface IntegrationTestResult {
  id: string;
  ok: boolean;
  message: string;
  mode?: 'live' | 'local';
  testedAt?: string;
}

export async function fetchIntegrations(): Promise<IntegrationStatus[]> {
  const res = await service.get<{ data: IntegrationStatus[] }>('/workschd/admin/config/integrations');
  return res.data.data;
}

export async function testIntegration(id: string, notify = false): Promise<IntegrationTestResult> {
  const res = await service.post<{ data: IntegrationTestResult }>(
    `/workschd/admin/config/integrations/${encodeURIComponent(id)}/test`,
    { notify },
    { timeout: 60000 },
  );
  return { ...res.data.data, testedAt: new Date().toLocaleString() };
}
