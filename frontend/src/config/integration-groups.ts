import type { IntegrationTabId } from '@/config/integration-tabs'
import { INTEGRATION_TESTS_BY_TAB } from '@/config/integration-tabs'

/** Config keys per integration test id (mirrors backend integration-registry). */
export const INTEGRATION_GROUP_KEYS: Record<string, string[]> = {
  smtp: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'],
  google: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'],
  kakao: ['KAKAO_REST_API_KEY', 'KAKAO_CLIENT_SECRET', 'KAKAO_REDIRECT_URI'],
  telegram: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_WEBHOOK_URL', 'TELEGRAM_BOT_USERNAME'],
  slack: ['SLACK_WEBHOOK_URL'],
  solapi: ['SOLAPI_API_KEY', 'SOLAPI_API_SECRET', 'SOLAPI_SENDER_PHONE', 'SOLAPI_KAKAO_PFID'],
  gemini: ['GEMINI_API_KEY'],
  claude: ['CLAUDE_API_KEY'],
  paddle: ['PADDLE_API_KEY', 'PADDLE_WEBHOOK_SECRET', 'PADDLE_CLIENT_TOKEN', 'PADDLE_ENV'],
  github: [
    'GITHUB_APP_ID',
    'GITHUB_APP_PRIVATE_KEY_BASE64',
    'GITHUB_APP_CLIENT_ID',
    'GITHUB_APP_CLIENT_SECRET',
    'GITHUB_WEBHOOK_SECRET',
  ],
  gitlab: ['GITLAB_WEBHOOK_SECRET'],
  anthropic: ['ANTHROPIC_API_KEY'],
  s3: ['S3_ENDPOINT', 'S3_BUCKET'],
  linear: ['LINEAR_API_KEY', 'LINEAR_TEAM_ID', 'LINEAR_PROJECT_ID', 'LINEAR_BUG_LABEL_ID', 'LINEAR_IMPROVEMENT_LABEL_ID'],
  vision_cam: ['VISION_CAM_BASE_URL'],
  vision_judge: ['VISION_JUDGE_BASE_URL'],
  dart: ['DART_API_KEY'],
  fred: ['FRED_API_KEY'],
  bok: ['BOK_API_KEY'],
  kis: ['KIS_API_KEY', 'KIS_API_SECRET'],
  data_go_kr: ['DATA_GO_KR_SERVICE_KEY'],
}

export function keysForIntegrationGroup(testId: string): string[] {
  return INTEGRATION_GROUP_KEYS[testId] ?? []
}

export function tabTestIds(tab: IntegrationTabId): string[] {
  return INTEGRATION_TESTS_BY_TAB[tab] ?? []
}