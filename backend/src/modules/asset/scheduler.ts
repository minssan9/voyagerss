import cron from 'node-cron';
import { configService } from '../../config/config-service';
import { AssetService } from './services/asset.service';

let running = false;
let started = false;

export function startAssetScheduler(): void {
  if (started) return;
  if (configService.get('ASSET_SYNC_ENABLED', 'false') !== 'true') {
    console.log('[AssetScheduler] Disabled (ASSET_SYNC_ENABLED != true)');
    return;
  }

  // 국내장 마감(15:30) 직후. 미국 종목은 전일 종가 기준으로 평가됨
  const expression = configService.get('ASSET_SYNC_CRON', '40 15 * * 1-5')!;
  const service = new AssetService();

  cron.schedule(
    expression,
    async () => {
      if (running) return;
      running = true;
      try {
        const r = await service.sync();
        console.log(`[AssetScheduler] Synced date=${r.date} accounts=${r.accounts} holdings=${r.holdings}`);
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        console.error('[AssetScheduler] Failed:', msg);
        await service.notify(`[토스증권] 계좌 수집 실패: ${msg}`);
      } finally {
        running = false;
      }
    },
    { timezone: 'Asia/Seoul' },
  );

  started = true;
  console.log(`[AssetScheduler] Started cron="${expression}" tz="Asia/Seoul"`);
}
