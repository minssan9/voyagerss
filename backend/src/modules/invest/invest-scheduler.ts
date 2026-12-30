import cron from 'node-cron';
import { isBackgroundJobsEnabled } from '../../config/background-jobs';
import { configService } from '../../config/config-service';
import type { InvestSyncService } from './services/invest-sync.service';

let started = false;
let running = false;

export function startInvestMacroScheduler(syncService: InvestSyncService): void {
  if (started) return;
  if (!isBackgroundJobsEnabled()) {
    console.log('[InvestMacroScheduler] Disabled (BACKGROUND_JOBS_ENABLED=false)');
    return;
  }

  const enabled = configService.get('INVEST_SYNC_ENABLED', 'true') !== 'false';
  if (!enabled) {
    console.log('[InvestMacroScheduler] Disabled (INVEST_SYNC_ENABLED=false)');
    return;
  }

  // Default: daily at 07:00 KST (after US market close and before KRX open)
  const expression = configService.get('INVEST_SYNC_CRON', '0 7 * * *')!;
  const timezone = configService.get('INVEST_SYNC_TIMEZONE', 'Asia/Seoul')!;

  cron.schedule(
    expression,
    async () => {
      if (running) {
        console.log('[InvestMacroScheduler] Skip: previous sync still active');
        return;
      }
      running = true;
      try {
        console.log('[InvestMacroScheduler] Daily macro indicator sync started');
        const summary = await syncService.syncAll({ triggerType: 'SCHEDULED' });
        console.log(
          `[InvestMacroScheduler] Finished total=${summary.total} ok=${summary.succeeded} failed=${summary.failed} skipped=${summary.skipped}`,
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error('[InvestMacroScheduler] Failed:', msg);
      } finally {
        running = false;
      }
    },
    { timezone },
  );

  started = true;
  console.log(`[InvestMacroScheduler] Started cron="${expression}" tz="${timezone}"`);

  // On first boot after deploy, automatically backfill recent 1Y (+ warm-up) for any empty indicators
  const autoInitialBackfill = configService.get('INVEST_AUTO_INITIAL_BACKFILL', 'true') !== 'false';
  if (autoInitialBackfill) {
    setTimeout(() => {
      if (running) return;
      running = true;
      syncService
        .syncMissingInitialBackfill()
        .then((summary) => {
          if (summary.total > 0) {
            console.log(
              `[InvestMacroScheduler] Initial backfill finished total=${summary.total} ok=${summary.succeeded} failed=${summary.failed} skipped=${summary.skipped}`,
            );
          }
        })
        .catch((err) => {
          const msg = err instanceof Error ? err.message : String(err);
          console.error('[InvestMacroScheduler] Initial backfill failed:', msg);
        })
        .finally(() => {
          running = false;
        });
    }, 3000).unref();
  }
}
