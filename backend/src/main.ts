import './load-env';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import helmet from 'helmet';
import { configService } from './config/config-service';
import { aiprConfigService } from './config/aipr-config-service';
import { webSocketService } from './modules/workschd/services/WebSocketService';
import { startWorkschdScraperScheduler } from './modules/workschd/scraper/scheduler';
import { startPrimaryDataScheduler } from './modules/primary-data/scheduler';
import { startDartOfficerAlertScheduler } from './modules/notify/dart-officer/scheduler';
import { startTelegramLinkPoller } from './modules/notify/telegram-poller';
import { NotifyChannelService } from './modules/notify/notify-channel.service';
import { resolveBackendHost, resolveBackendPort, TRUST_PROXY_HOPS } from './server-config';
import { configureLoggerFromConfig } from './utils/logger';
import { bootstrapDatabase } from './config/bootstrap-database';
import aiprRouter from './modules/aipr/routes';
import { initWorkers } from './modules/aipr/worker/worker-setup';
import { localeMiddleware } from './modules/common/i18n-locale';
import { I18nExceptionFilter } from './modules/common/i18n-exception.filter';

async function bootstrap() {
  await bootstrapDatabase();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['log', 'warn', 'error'], rawBody: true });
  // 컨설팅 문구(locale JSON) 저장 요청이 기본 100kb 를 넘을 수 있다
  app.useBodyParser('json', { limit: '1mb' });

  // Load config from DB before CORS setup (CORS reads ALLOWED_ORIGINS at request time,
  // but initialize() ensures the cache is populated first)
  await configService.initialize();
  await aiprConfigService.initialize();
  configureLoggerFromConfig();

  const expressInstance = app.getHttpAdapter().getInstance();
  expressInstance.set('trust proxy', TRUST_PROXY_HOPS);

  // CORS must be registered before legacy route handlers
  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      const rawOrigins = configService.get('ALLOWED_ORIGINS', 'http://localhost:9003')!;
      const allowedOrigins = rawOrigins.split(',').map((o) => o.trim()).filter(Boolean);
      const isAllowed =
        allowedOrigins.includes(origin) ||
        /^https:\/\/[a-zA-Z0-9-]+\.vercel\.app$/.test(origin);
      callback(isAllowed ? null : new Error(`CORS: origin "${origin}" not allowed`), isAllowed);
    },
    credentials: true,
  });

  if (configService.get('HELMET_ENABLED', 'true') !== 'false') {
    app.use(helmet());
  }

  app.use(localeMiddleware);
  app.useGlobalFilters(new I18nExceptionFilter());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  // workschd: migrated to NestJS WorkschdModule
  // aviation: migrated to NestJS AviationModule

  expressInstance.get('/health', (_: any, res: any) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Mount aipr Express router at /api/aipr
  expressInstance.use('/api/aipr', aiprRouter);

  // Global prefix applies to future NestJS @Controller() routes
  app.setGlobalPrefix('api');

  // WebSocket — must use NestJS-managed HTTP server, not a separately created server
  const httpServer = app.getHttpServer();
  webSocketService.initialize(httpServer);

  startWorkschdScraperScheduler();
  startPrimaryDataScheduler();
  startDartOfficerAlertScheduler();
  startTelegramLinkPoller(app.get(NotifyChannelService));
  initWorkers();

  const PORT = resolveBackendPort();
  const HOST = resolveBackendHost();

  await app.listen(PORT, HOST);
  console.log(`[NestJS] Server running on ${HOST}:${PORT}`);
  console.log(`[NestJS] WebSocket initialized on port ${PORT}`);
}

bootstrap().catch((err) => {
  console.error('Bootstrap failed:', err);
  process.exit(1);
});
