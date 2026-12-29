import { configService } from '../../../config/config-service';

export type IntegrationId =
  | 'smtp'
  | 'dart'
  | 'telegram'
  | 'slack'
  | 'solapi'
  | 'google'
  | 'kakao'
  | 'linear'
  | 'fred'
  | 'bok'
  | 'kis'
  | 'data_go_kr'
  | 'gemini'
  | 'claude'
  | 'paddle'
  | 'github'
  | 'gitlab'
  | 'anthropic'
  | 's3'
  | 'vision_cam'
  | 'vision_judge';

export interface IntegrationDefinition {
  id: IntegrationId;
  /** All keys shown in the admin group */
  keys: string[];
  /** Subset that must be set for "configured" */
  requiredKeys: string[];
  smtpDbFirst?: boolean;
}

export const INTEGRATION_DEFINITIONS: IntegrationDefinition[] = [
  {
    id: 'smtp',
    keys: ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'],
    requiredKeys: ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'],
    smtpDbFirst: true,
  },
  {
    id: 'google',
    keys: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'],
    requiredKeys: ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI'],
  },
  {
    id: 'kakao',
    keys: ['KAKAO_REST_API_KEY', 'KAKAO_CLIENT_SECRET', 'KAKAO_REDIRECT_URI'],
    requiredKeys: ['KAKAO_REST_API_KEY', 'KAKAO_CLIENT_SECRET', 'KAKAO_REDIRECT_URI'],
  },
  { id: 'telegram', keys: ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_WEBHOOK_URL', 'TELEGRAM_BOT_USERNAME'], requiredKeys: ['TELEGRAM_BOT_TOKEN'] },
  { id: 'slack', keys: ['SLACK_WEBHOOK_URL'], requiredKeys: ['SLACK_WEBHOOK_URL'] },
  {
    id: 'solapi',
    keys: ['SOLAPI_API_KEY', 'SOLAPI_API_SECRET', 'SOLAPI_SENDER_PHONE', 'SOLAPI_KAKAO_PFID'],
    requiredKeys: ['SOLAPI_API_KEY', 'SOLAPI_API_SECRET'],
  },
  { id: 'gemini', keys: ['GEMINI_API_KEY'], requiredKeys: ['GEMINI_API_KEY'] },
  { id: 'claude', keys: ['CLAUDE_API_KEY'], requiredKeys: ['CLAUDE_API_KEY'] },
  {
    id: 'paddle',
    keys: ['PADDLE_API_KEY', 'PADDLE_WEBHOOK_SECRET', 'PADDLE_CLIENT_TOKEN', 'PADDLE_ENV'],
    requiredKeys: ['PADDLE_API_KEY', 'PADDLE_CLIENT_TOKEN'],
  },
  {
    id: 'github',
    keys: [
      'GITHUB_APP_ID',
      'GITHUB_APP_PRIVATE_KEY_BASE64',
      'GITHUB_APP_CLIENT_ID',
      'GITHUB_APP_CLIENT_SECRET',
      'GITHUB_WEBHOOK_SECRET',
    ],
    requiredKeys: ['GITHUB_APP_ID', 'GITHUB_APP_PRIVATE_KEY_BASE64'],
  },
  { id: 'gitlab', keys: ['GITLAB_WEBHOOK_SECRET'], requiredKeys: ['GITLAB_WEBHOOK_SECRET'] },
  { id: 'anthropic', keys: ['ANTHROPIC_API_KEY'], requiredKeys: ['ANTHROPIC_API_KEY'] },
  { id: 's3', keys: ['S3_ENDPOINT', 'S3_BUCKET'], requiredKeys: ['S3_ENDPOINT', 'S3_BUCKET'] },
  { id: 'linear', keys: ['LINEAR_API_KEY', 'LINEAR_TEAM_ID', 'LINEAR_PROJECT_ID', 'LINEAR_BUG_LABEL_ID', 'LINEAR_IMPROVEMENT_LABEL_ID'], requiredKeys: ['LINEAR_API_KEY'] },
  { id: 'vision_cam', keys: ['VISION_CAM_BASE_URL'], requiredKeys: ['VISION_CAM_BASE_URL'] },
  { id: 'vision_judge', keys: ['VISION_JUDGE_BASE_URL'], requiredKeys: ['VISION_JUDGE_BASE_URL'] },
  { id: 'dart', keys: ['DART_API_KEY'], requiredKeys: ['DART_API_KEY'] },
  { id: 'fred', keys: ['FRED_API_KEY'], requiredKeys: ['FRED_API_KEY'] },
  { id: 'bok', keys: ['BOK_API_KEY'], requiredKeys: ['BOK_API_KEY'] },
  { id: 'kis', keys: ['KIS_API_KEY', 'KIS_API_SECRET'], requiredKeys: ['KIS_API_KEY', 'KIS_API_SECRET'] },
  { id: 'data_go_kr', keys: ['DATA_GO_KR_SERVICE_KEY'], requiredKeys: ['DATA_GO_KR_SERVICE_KEY'] },
];

function keyPresent(key: string, smtpDbFirst?: boolean): boolean {
  if (smtpDbFirst || key.startsWith('SMTP_')) {
    return Boolean(configService.get(key, '')?.trim());
  }
  if (process.env[key]?.trim()) return true;
  return Boolean(configService.get(key, '')?.trim());
}

function keySource(key: string): 'db' | 'env' {
  if (key.startsWith('SMTP_') && configService.hasStoredValue(key)) return 'db';
  return process.env[key] !== undefined ? 'env' : 'db';
}

export function integrationConfigured(def: IntegrationDefinition): boolean {
  if (def.id === 'github' || def.id === 'paddle') {
    return def.keys
      .filter((key) => key !== 'PADDLE_ENV')
      .some((key) => keyPresent(key, def.smtpDbFirst));
  }
  return def.requiredKeys.every((key) => keyPresent(key, def.smtpDbFirst));
}

export function integrationSource(def: IntegrationDefinition): 'db' | 'env' | 'mixed' {
  const sources = new Set(def.requiredKeys.map((k) => keySource(k)));
  if (sources.size > 1) return 'mixed';
  return sources.has('env') ? 'env' : 'db';
}

export function findIntegration(id: string): IntegrationDefinition | undefined {
  return INTEGRATION_DEFINITIONS.find((item) => item.id === id);
}