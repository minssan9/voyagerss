/**
 * Legacy seed: copy current .env values into system_config as fallback rows.
 * Runtime reads process.env first; DB is used only when the env key is absent.
 * Idempotent — runs upsert so existing DB values are preserved unless --force flag is passed.
 *
 * Usage:
 *   npx ts-node src/config/seed-config.ts
 *   npx ts-node src/config/seed-config.ts --force   # overwrite existing DB values
 */
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '../.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

import { configService } from './config-service';

export interface SeedEntry {
  key: string;
  category: string;
  description: string;
}

export const SEED_KEYS: SeedEntry[] = [
  // JWT
  { key: 'JWT_SECRET',             category: 'jwt',      description: '공유 JWT 서명 시크릿 (workschd)' },
  { key: 'JWT_ACCESS_SECRET',      category: 'jwt',      description: 'Access 토큰 서명 시크릿' },
  { key: 'JWT_REFRESH_SECRET',     category: 'jwt',      description: 'Refresh 토큰 서명 시크릿' },
  { key: 'ACCESS_TOKEN_EXPIRY',    category: 'jwt',      description: 'Access 토큰 만료 시간 (예: 15m)' },
  { key: 'REFRESH_TOKEN_EXPIRY',   category: 'jwt',      description: 'Refresh 토큰 만료 시간 (예: 7d)' },
  // OAuth2
  { key: 'GOOGLE_CLIENT_ID',       category: 'oauth2',   description: 'Google OAuth2 클라이언트 ID' },
  { key: 'GOOGLE_CLIENT_SECRET',   category: 'oauth2',   description: 'Google OAuth2 클라이언트 시크릿' },
  { key: 'GOOGLE_REDIRECT_URI',    category: 'oauth2',   description: 'Google OAuth2 콜백 URI' },
  { key: 'KAKAO_REST_API_KEY',     category: 'oauth2',   description: 'Kakao REST API 키' },
  { key: 'KAKAO_CLIENT_SECRET',    category: 'oauth2',   description: 'Kakao 클라이언트 시크릿' },
  { key: 'KAKAO_REDIRECT_URI',     category: 'oauth2',   description: 'Kakao 콜백 URI' },
  // SMTP
  { key: 'SMTP_HOST',              category: 'smtp',     description: 'SMTP 서버 호스트' },
  { key: 'SMTP_PORT',              category: 'smtp',     description: 'SMTP 서버 포트' },
  { key: 'SMTP_USER',              category: 'smtp',     description: 'SMTP 인증 사용자명' },
  { key: 'SMTP_PASS',              category: 'smtp',     description: 'SMTP 인증 비밀번호' },
  { key: 'SMTP_FROM',              category: 'smtp',     description: 'SMTP 발신자 이메일' },
  // SMS (Solapi)
  { key: 'SOLAPI_API_KEY',         category: 'sms',      description: 'Solapi API 키' },
  { key: 'SOLAPI_API_SECRET',      category: 'sms',      description: 'Solapi API 시크릿' },
  { key: 'SOLAPI_SENDER_PHONE',    category: 'sms',      description: 'Solapi 발신 전화번호' },
  { key: 'SOLAPI_KAKAO_PFID',      category: 'sms',      description: 'Solapi 카카오 PF ID' },
  // Finance APIs
  { key: 'BOK_API_KEY',            category: 'finance',  description: '한국은행 ECOS API 키' },
  { key: 'DART_API_KEY',           category: 'finance',  description: 'DART (금융감독원) API 키' },
  { key: 'FRED_API_KEY',           category: 'finance',  description: 'FRED (St. Louis Fed) API 키' },
  { key: 'DATA_GO_KR_SERVICE_KEY', category: 'finance',  description: '공공데이터포털 인증키 (관세청 수출입 등)' },
  { key: 'KIS_API_KEY',            category: 'finance',  description: 'KIS (한국투자증권) API 키' },
  { key: 'KIS_API_SECRET',         category: 'finance',  description: 'KIS API 시크릿' },
  // App
  { key: 'FRONTEND_URL',           category: 'app',      description: '프론트엔드 기본 URL' },
  { key: 'ALLOWED_ORIGINS',        category: 'app',      description: '허용된 CORS origins (쉼표 구분)' },
  { key: 'BACKEND_PUBLIC_URL',     category: 'app',      description: '공개 백엔드 URL' },
  { key: 'CORS_ENABLED',           category: 'app',      description: 'CORS 활성화 (true/false)' },
  { key: 'HELMET_ENABLED',         category: 'app',      description: 'Helmet 활성화 (true/false)' },
  { key: 'BASE_PATH',              category: 'app',      description: '로컬 파일 저장 기본 경로 (aviation 등)' },
  // Frontend public (GET /api/workschd/config/public 로 비인증 노출 — 민감정보 금지)
  { key: 'CONSULTING_CONTACT_EMAIL', category: 'frontend', description: 'AI 컨설팅 랜딩(/) 상담 문의 수신 이메일 (비우면 이메일 CTA 숨김)' },
  { key: 'COMPANY_NAME_EN',          category: 'frontend', description: '푸터 사업자 정보(영문) — 상호. 비우면 VoyagerSS' },
  { key: 'COMPANY_CEO_EN',           category: 'frontend', description: '푸터 사업자 정보(영문) — 대표자' },
  { key: 'COMPANY_BUSINESS_REG_NO',  category: 'frontend', description: '푸터 사업자 정보 — 사업자등록번호' },
  { key: 'COMPANY_ADDRESS_EN',       category: 'frontend', description: '푸터 사업자 정보(영문) — 주소. 예) 94 Ieum 4-ro, Geomdan-gu, Incheon 23564, Republic of Korea' },
  { key: 'COMPANY_PHONE',            category: 'frontend', description: '푸터 사업자 정보 — 대표 전화' },
  { key: 'PADDLE_CLIENT_TOKEN',      category: 'frontend', description: 'Paddle client-side token (공개용). 비우면 결제 버튼 대신 이메일 문의' },
  { key: 'PADDLE_ENV',               category: 'frontend', description: 'Paddle 환경: sandbox / production' },
  // Payment (서버 전용 — 암호화 저장)
  { key: 'PADDLE_API_KEY',           category: 'payment',  description: 'Paddle API key (환불·구독 해지 호출)' },
  { key: 'PADDLE_WEBHOOK_SECRET',    category: 'payment',  description: 'Paddle notification destination secret (webhook 서명 검증)' },
  // Scraper
  { key: 'WORKSCHD_SCRAPER_ENABLED',                     category: 'scraper', description: '스크래퍼 스케줄러 활성화 (true/false)' },
  { key: 'WORKSCHD_SCRAPER_CRON',                        category: 'scraper', description: '스크래퍼 cron 표현식' },
  // Primary-source macro / market data ingestion (official APIs only)
  { key: 'PD_INGESTION_ENABLED',       category: 'primary_data', description: '1차 출처 데이터 수집 스케줄러 (true/false)' },
  { key: 'PD_INGESTION_CRON',          category: 'primary_data', description: '수집 cron (KST 기본 06:30)' },
  { key: 'PD_INGESTION_TIMEZONE',      category: 'primary_data', description: '수집 스케줄 타임존' },
  { key: 'PD_ADAPTERS',                category: 'primary_data', description: '쉼표 구분 어댑터 ID 필터 (비우면 전체)' },
  { key: 'PD_TWSE_SYMBOLS',            category: 'primary_data', description: 'TWSE 월매출 종목 필터 (비우면 전체)' },
  { key: 'PD_TWSE_MASTER_LIMIT',       category: 'primary_data', description: 'TWSE 마스터 최대 행 (0=전체)' },
  { key: 'PD_FRED_CREDIT_SERIES',      category: 'primary_data', description: 'FRED 신용 스프레드 시리즈 ID 목록' },
  { key: 'PD_FRED_LOOKBACK_DAYS',      category: 'primary_data', description: 'FRED 조회 일수' },
  { key: 'PD_KOREA_TRADE_UNIVERSE_JSON', category: 'primary_data', description: '관세청 HS×국가 수집 유니버스 JSON' },
  { key: 'PD_KOREA_TRADE_MONTHS_BACK', category: 'primary_data', description: '관세청 조회 개월 수' },
  { key: 'PD_DART_CORP_LIMIT',         category: 'primary_data', description: 'DART corpCode 파싱 최대 건수' },
  { key: 'PD_DART_DISCLOSURE_DAYS',    category: 'primary_data', description: 'DART 공시 인덱스 조회 일수' },
  { key: 'WORKSCHD_SCRAPER_LISTING_URL_OVERRIDES_JSON',  category: 'scraper', description: '장례식장 URL 오버라이드 JSON' },
  // Telegram
  { key: 'TELEGRAM_BOT_TOKEN',     category: 'telegram', description: 'Telegram 봇 토큰' },
  { key: 'TELEGRAM_WEBHOOK_URL',   category: 'telegram', description: 'Telegram 웹훅 URL' },
  { key: 'TELEGRAM_BOT_USERNAME',  category: 'telegram', description: 'Telegram 봇 username (@ 없이). 비우면 getMe로 조회' },
  // DART 임원·주요주주 공시 알림
  { key: 'DART_OFFICER_ALERT_ENABLED',  category: 'dart_alert', description: 'DART 임원·주요주주 알림 스케줄러 (true/false, 기본 true)' },
  { key: 'DART_OFFICER_ALERT_CRON',     category: 'dart_alert', description: 'DART 알림 cron (기본 매일 20:00)' },
  { key: 'DART_OFFICER_ALERT_TIMEZONE', category: 'dart_alert', description: 'DART 알림 타임존 (기본 Asia/Seoul)' },
  { key: 'DART_OFFICER_LOOKBACK_DAYS',  category: 'dart_alert', description: 'DART 조회 일수 (기본 1, 당일 포함)' },
  { key: 'DART_OFFICER_MAX_PAGES',      category: 'dart_alert', description: 'DART list.json 최대 페이지 (기본 20)' },
  // Invest macro indicators daily sync
  { key: 'INVEST_SYNC_ENABLED',         category: 'invest',   description: '투자 매크로 지표 일별 자동 동기화 스케줄러 (true/false, 기본 true)' },
  { key: 'INVEST_SYNC_CRON',            category: 'invest',   description: '투자 매크로 지표 동기화 cron (기본 매일 07:00 KST)' },
  { key: 'INVEST_SYNC_TIMEZONE',        category: 'invest',   description: '투자 매크로 지표 동기화 타임존 (기본 Asia/Seoul)' },
  { key: 'INVEST_SYNC_LOOKBACK_DAYS',   category: 'invest',   description: '일별 자동 동기화 조회 일수 (기본 45일)' },
  { key: 'INVEST_INITIAL_BACKFILL_DAYS', category: 'invest',  description: '초기 자동 백필 기간 일수 (기본 365일 + 워밍업 버퍼)' },
  { key: 'INVEST_AUTO_INITIAL_BACKFILL', category: 'invest',  description: '기동 시 미수집 지표 자동 초기 백필 여부 (true/false, 기본 true)' },
  // Asset (토스증권 Open API)
  // AI
  { key: 'GEMINI_API_KEY',         category: 'ai',       description: 'Google Gemini API 키' },
  { key: 'CLAUDE_API_KEY',         category: 'ai',       description: 'Anthropic Claude API 키' },
  // Security
  { key: 'MFA_ENCRYPTION_KEY',     category: 'security', description: 'MFA 백업 코드 암호화 키' },
  { key: 'API_RATE_LIMIT_WINDOW_MS', category: 'security', description: 'API rate limit window (ms)' },
  { key: 'API_RATE_LIMIT_MAX_REQUESTS', category: 'security', description: 'API rate limit max requests per window' },
  // Notifications
  { key: 'SLACK_WEBHOOK_URL',      category: 'notifications', description: 'Slack incoming webhook URL' },
  { key: 'LINEAR_API_KEY',         category: 'notifications', description: 'Linear Personal API Key — 피드백 등록 시 이슈 생성 (미설정 시 생략)' },
  { key: 'LINEAR_TEAM_ID',         category: 'notifications', description: '피드백 이슈를 생성할 Linear 팀 ID(UUID)' },
  { key: 'LINEAR_PROJECT_ID',      category: 'notifications', description: '피드백 이슈를 넣을 Linear 프로젝트 ID(UUID, 선택)' },
  { key: 'LINEAR_BUG_LABEL_ID',    category: 'notifications', description: '불편사항(BUG) 이슈 Linear 라벨 ID (선택)' },
  { key: 'LINEAR_IMPROVEMENT_LABEL_ID', category: 'notifications', description: '개선사항(IMPROVEMENT) 이슈 Linear 라벨 ID (선택)' },
  { key: 'WORKSCHD_KAKAO_NOTIFICATIONS_ENABLED', category: 'workschd', description: '카카오 알림 발송 (true/false). 기본값 false. 이메일·앱 알림은 유지' },
  // Scheduler
  { key: 'ENABLE_SCHEDULER',       category: 'scheduler', description: '데이터 수집 스케줄러 활성화' },
  { key: 'SCHEDULER_TIMEZONE',     category: 'scheduler', description: '스케줄러 타임존' },
  { key: 'DATA_COLLECTION_CRON',   category: 'scheduler', description: '데이터 수집 cron 표현식' },
  { key: 'WEEKEND_DATA_COLLECTION', category: 'scheduler', description: '주말 데이터 수집 (true/false)' },
  // Cache
  { key: 'ENABLE_CACHE',           category: 'cache',    description: '캐시 활성화 (true/false)' },
  { key: 'CACHE_TTL_MINUTES',      category: 'cache',    description: '캐시 TTL (분)' },
  // Logging
  { key: 'LOG_LEVEL',              category: 'logging',  description: '로그 레벨 (info/debug/warn/error)' },
  { key: 'LOG_FILE_PATH',          category: 'logging',  description: '로그 파일 경로' },
  // Swagger docs
  { key: 'SWAGGER_DEV_URL',        category: 'docs',     description: 'Swagger 개발 서버 URL' },
  { key: 'SWAGGER_PROD_URL',       category: 'docs',     description: 'Swagger 프로덕션 서버 URL' },
];

export async function seedConfig(force = false) {
  console.log(`[seed-config] Starting seed (force=${force})...`);

  // Initialize configService to connect to DB (no DB read needed for seeding)
  // We bypass initialize() and directly use set() which does upsert
  let seeded = 0;
  let skipped = 0;

  for (const entry of SEED_KEYS) {
    const envValue = process.env[entry.key];
    if (!envValue) {
      console.log(`  SKIP (not in .env): ${entry.key}`);
      skipped++;
      continue;
    }

    if (!force) {
      // Check if already exists in DB
      const { commonPrisma } = await import('./prisma');
      const existing = await commonPrisma.systemConfig.findUnique({ where: { key: entry.key } });
      if (existing) {
        console.log(`  SKIP (already in DB): ${entry.key}`);
        skipped++;
        continue;
      }
    }

    await configService.set(entry.key, envValue, {
      description: entry.description,
      category: entry.category,
      updatedBy: 'seed-script',
    });

    console.log(`  SEEDED: ${entry.key}`);
    seeded++;
  }

  console.log(`\n[seed-config] Done. seeded=${seeded}, skipped=${skipped}`);
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  seedConfig(force)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[seed-config] Failed:', err);
      process.exit(1);
    });
}

