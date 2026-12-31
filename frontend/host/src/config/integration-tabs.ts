export type IntegrationTabId = 'global' | 'aipr' | 'vision' | 'collection'

const GLOBAL = new Set([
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
])

const AIPR = new Set([
  'JWT_REFRESH_TTL',
  'GITHUB_APP_ID',
  'GITHUB_APP_PRIVATE_KEY_BASE64',
  'GITHUB_APP_CLIENT_ID',
  'GITHUB_APP_CLIENT_SECRET',
  'GITHUB_WEBHOOK_SECRET',
  'ANTHROPIC_API_KEY',
  'AIPR_AGENT_PROVIDER',
  'S3_ENDPOINT',
  'S3_BUCKET',
  'WIDGET_ORIGIN_ALLOWLIST',
  'ADMIN_URL',
  'API_URL',
  'GITLAB_WEBHOOK_SECRET',
  'LINEAR_API_KEY',
  'LINEAR_TEAM_ID',
  'LINEAR_PROJECT_ID',
  'LINEAR_BUG_LABEL_ID',
  'LINEAR_IMPROVEMENT_LABEL_ID',
])

const VISION = new Set(['VISION_CAM_BASE_URL', 'VISION_JUDGE_BASE_URL'])

const COLLECTION = new Set([
  'BOK_API_KEY',
  'DART_API_KEY',
  'FRED_API_KEY',
  'DATA_GO_KR_SERVICE_KEY',
  'KIS_API_KEY',
  'KIS_API_SECRET',
])

export const INTEGRATION_MANAGED_KEYS = new Set<string>([...GLOBAL, ...AIPR, ...VISION, ...COLLECTION])

const TAB_MAP: Record<IntegrationTabId, Set<string>> = {
  global: GLOBAL,
  aipr: AIPR,
  vision: VISION,
  collection: COLLECTION,
}

export function keysForIntegrationTab(tab: IntegrationTabId): Set<string> {
  return TAB_MAP[tab]
}

/** Integration test ids shown per tab (connection tests). */
export const INTEGRATION_TESTS_BY_TAB: Record<IntegrationTabId, string[]> = {
  global: ['smtp', 'telegram', 'slack', 'solapi', 'google', 'kakao', 'gemini', 'claude', 'paddle'],
  aipr: ['github', 'gitlab', 'anthropic', 's3', 'linear'],
  vision: ['vision_cam', 'vision_judge'],
  collection: ['dart', 'fred', 'bok', 'kis', 'data_go_kr'],
}