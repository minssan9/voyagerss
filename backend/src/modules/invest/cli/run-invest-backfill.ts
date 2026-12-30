/**
 * Re-runnable CLI to backfill macro investment indicators (default: recent 1 year + warm-up buffer).
 *
 * Usage (from backend/):
 *   npm run invest:backfill
 *   npm run invest:backfill -- --days=365
 *   npm run invest:backfill -- --from=2025-10-01 --to=2026-12-30
 *   npm run invest:backfill -- --code=GOLD,KR_M2
 */
import '../../../load-env';
import { configService } from '../../../config/config-service';
import { InvestPrismaService } from '../../../prisma/invest-prisma.service';
import { YahooChartSource } from '../sources/yahoo-chart.source';
import { FredCsvSource } from '../sources/fred-csv.source';
import { FredApiSource } from '../sources/fred-api.source';
import { EcosSource } from '../sources/ecos.source';
import { SourceRegistryService } from '../sources/source-registry.service';
import {
  DEFAULT_INITIAL_BACKFILL_DAYS,
  InvestSyncService,
  type SyncIndicatorResult,
} from '../services/invest-sync.service';

function parseArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length).trim() : undefined;
}

async function main() {
  await configService.initialize();

  const prisma = new InvestPrismaService();
  await prisma.$connect();

  try {
    const fredCsv = new FredCsvSource();
    const sources = new SourceRegistryService(
      new YahooChartSource(),
      fredCsv,
      new FredApiSource(fredCsv),
      new EcosSource(),
    );
    const syncService = new InvestSyncService(prisma, sources);

    const fromDate = parseArg('from');
    const toDate = parseArg('to');
    const daysRaw = parseArg('days');
    const days = fromDate ? undefined : Number(daysRaw) || DEFAULT_INITIAL_BACKFILL_DAYS;
    const codesArg = parseArg('code');
    const codes = codesArg
      ? codesArg
          .split(',')
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean)
      : null;

    let results: SyncIndicatorResult[];
    if (codes && codes.length > 0) {
      const matched = await prisma.investIndicator.findMany({
        where: { code: { in: codes } },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      });
      results = [];
      for (let i = 0; i < matched.length; i += 1) {
        results.push(
          await syncService.syncOne(matched[i].id, {
            fromDate,
            toDate,
            days,
            triggerType: 'BACKFILL',
          }),
        );
        if (i + 1 < matched.length) {
          await new Promise((r) => setTimeout(r, 600));
        }
      }
    } else {
      const summary = await syncService.syncAll({
        fromDate,
        toDate,
        days,
        triggerType: 'BACKFILL',
      });
      results = summary.results;
    }

    for (const r of results) {
      console.log(
        `[${r.status}] ${r.code.padEnd(10)} fetched=${String(r.fetchedCount).padStart(4)} upserted=${String(r.upsertedCount).padStart(4)} | ${r.message}`,
      );
    }

    const failed = results.filter((r) => r.status === 'FAILED');
    console.log(
      `\n[invest:backfill] Done total=${results.length} ok=${results.filter((r) => r.status === 'SUCCESS').length} failed=${failed.length}`,
    );
    if (failed.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('[invest:backfill] Fatal error:', err);
  process.exit(1);
});
