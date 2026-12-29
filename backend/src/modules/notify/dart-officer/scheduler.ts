import cron from 'node-cron';
import { isBackgroundJobsEnabled } from '../../../config/background-jobs';
import { configService } from '../../../config/config-service';
import { runDartOfficerAlert } from './dart-officer-alert.service';

let running = false;
let started = false;

export function startDartOfficerAlertScheduler(): void {
  if (started) return;
  if (!isBackgroundJobsEnabled()) {
    console.log('[DartOfficerAlert] Disabled (BACKGROUND_JOBS_ENABLED=false)');
    return;
  }

  const enabled = configService.get('DART_OFFICER_ALERT_ENABLED', 'true') === 'true';
  if (!enabled) {
    console.log('[DartOfficerAlert] Disabled (DART_OFFICER_ALERT_ENABLED != true)');
    return;
  }

  const expression = configService.get('DART_OFFICER_ALERT_CRON', '0 20 * * *')!;
  const timezone = configService.get('DART_OFFICER_ALERT_TIMEZONE', 'Asia/Seoul')!;

  cron.schedule(
    expression,
    async () => {
      if (running) {
        console.log('[DartOfficerAlert] Skip: previous run still active');
        return;
      }
      running = true;
      try {
        const result = await runDartOfficerAlert();
        console.log(
          `[DartOfficerAlert] status=${result.status} matches=${result.matchCount} sent=${result.sent}/${result.recipients}`,
        );
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        console.error('[DartOfficerAlert] Failed:', msg);
      } finally {
        running = false;
      }
    },
    { timezone },
  );

  started = true;
  console.log(`[DartOfficerAlert] Started cron="${expression}" tz="${timezone}"`);
}
