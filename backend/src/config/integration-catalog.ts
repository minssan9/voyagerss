import { AIPR_SEED_KEYS } from './seed-aipr-config';
import { SEED_KEYS, type SeedEntry } from './seed-config';
import { AIPR_SENSITIVE_KEYS, WORKSCHD_SENSITIVE_KEYS } from './sensitive-keys';

export type IntegrationTabId = 'global' | 'aipr' | 'vision' | 'collection';

export const VISION_CATALOG_ENTRIES: SeedEntry[] = [
  {
    key: 'VISION_CAM_BASE_URL',
    category: 'vision',
    description: 'vision_cam 서비스 base URL (예: http://127.0.0.1:8080)',
  },
  {
    key: 'VISION_JUDGE_BASE_URL',
    category: 'vision',
    description: 'vision_judge 서비스 base URL (예: http://127.0.0.1:8000)',
  },
];

const GLOBAL_KEYS = new Set([
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_FROM',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'GOOGLE_REDIRECT_URI',
  'KAKAO_REST_API_KEY',
  'KAKAO_CLIENT_SECRET',
  'KAKAO_REDIRECT_URI',
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_WEBHOOK_URL',
  'TELEGRAM_BOT_USERNAME',
  'SLACK_WEBHOOK_URL',
  'SOLAPI_API_KEY',
  'SOLAPI_API_SECRET',
  'SOLAPI_SENDER_PHONE',
  'SOLAPI_KAKAO_PFID',
  'GEMINI_API_KEY',
  'CLAUDE_API_KEY',
  'PADDLE_API_KEY',
  'PADDLE_WEBHOOK_SECRET',
  'PADDLE_CLIENT_TOKEN',
  'PADDLE_ENV',
]);

const AIPR_KEYS = new Set([
  ...AIPR_SEED_KEYS.map((e) => e.key),
  'LINEAR_API_KEY',
  'LINEAR_TEAM_ID',
  'LINEAR_PROJECT_ID',
  'LINEAR_BUG_LABEL_ID',
  'LINEAR_IMPROVEMENT_LABEL_ID',
]);

const COLLECTION_KEYS = new Set([
  'BOK_API_KEY',
  'DART_API_KEY',
  'FRED_API_KEY',
  'DATA_GO_KR_SERVICE_KEY',
  'KIS_API_KEY',
  'KIS_API_SECRET',
]);

const VISION_KEYS = new Set(VISION_CATALOG_ENTRIES.map((e) => e.key));

export const INTEGRATION_MANAGED_KEYS = new Set<string>([
  ...GLOBAL_KEYS,
  ...AIPR_KEYS,
  ...COLLECTION_KEYS,
  ...VISION_KEYS,
]);

const HIDDEN_KEYS = new Set(['MFA_ENCRYPTION_KEY', 'JWT_SECRET', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']);

export function allCatalogSeedEntries(): SeedEntry[] {
  const keys = new Set<string>();
  const out: SeedEntry[] = [];
  for (const entry of [...SEED_KEYS, ...AIPR_SEED_KEYS, ...VISION_CATALOG_ENTRIES]) {
    if (keys.has(entry.key)) continue;
    keys.add(entry.key);
    out.push(entry);
  }
  return out;
}

export function findCatalogEntry(key: string): SeedEntry | undefined {
  return allCatalogSeedEntries().find((e) => e.key === key);
}

export function catalogItemIsSecret(key: string): boolean {
  return WORKSCHD_SENSITIVE_KEYS.has(key) || AIPR_SENSITIVE_KEYS.has(key);
}

export function getUnifiedCatalog(categories?: string[]): {
  key: string;
  category: string;
  description: string | null;
  isSecret: boolean;
}[] {
  const catSet =
    categories && categories.length > 0
      ? new Set(categories.map((c) => c.trim()).filter(Boolean))
      : null;

  return allCatalogSeedEntries()
    .filter((entry) => {
      if (HIDDEN_KEYS.has(entry.key)) return false;
      return !catSet || catSet.has(entry.category);
    })
    .map((entry) => ({
      key: entry.key,
      category: entry.category,
      description: entry.description,
      isSecret: catalogItemIsSecret(entry.key),
    }));
}

export function integrationTabForKey(key: string): IntegrationTabId | null {
  if (GLOBAL_KEYS.has(key)) return 'global';
  if (AIPR_KEYS.has(key)) return 'aipr';
  if (VISION_KEYS.has(key)) return 'vision';
  if (COLLECTION_KEYS.has(key)) return 'collection';
  return null;
}

export function keysForIntegrationTab(tab: IntegrationTabId): Set<string> {
  switch (tab) {
    case 'global':
      return GLOBAL_KEYS;
    case 'aipr':
      return AIPR_KEYS;
    case 'vision':
      return VISION_KEYS;
    case 'collection':
      return COLLECTION_KEYS;
    default:
      return new Set();
  }
}