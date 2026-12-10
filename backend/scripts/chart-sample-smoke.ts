/**
 * Smoke: fetch LGC charts, download PDFs, rasterize+analyze, print symbol counts.
 * Usage (from backend/): npm run chart:smoke
 */
import '../src/load-env';
import { cycleAt } from '../src/modules/aviation/faa-charts.service';
import { FaaChartsService } from '../src/modules/aviation/faa-charts.service';
import { ChartAnalyzeService } from '../src/modules/aviation/charts/chart-analyze.service';
import { AviationPrismaService } from '../src/prisma/aviation-prisma.service';
import { VisionConfigStore } from '../src/modules/vision/vision-config.store';

const API_BASE = (process.env.CHART_SMOKE_API_BASE || 'http://127.0.0.1:9002/api').replace(/\/$/, '');

async function viaHttp() {
  const cycle = cycleAt(Date.now()).cycle;
  const chartsRes = await fetch(`${API_BASE}/aviation/charts/airports/LGC`);
  const chartsBody = (await chartsRes.json()) as { data?: { charts?: { pdf: string; code: string }[]; cycle?: string } };
  const charts = chartsBody.data?.charts ?? [];
  const activeCycle = chartsBody.data?.cycle ?? cycle;
  const pick = (code: string) => charts.find((c) => c.code === code);
  const picked = [pick('APD'), pick('DP'), pick('IAP')].filter(Boolean).slice(0, 3) as { pdf: string; code: string }[];
  if (!picked.length) {
    throw new Error('No APD/DP/IAP charts in metafile response');
  }
  for (const chart of picked) {
    const pdfRes = await fetch(`${API_BASE}/aviation/charts/pdf/${activeCycle}/${chart.pdf}`);
    if (!pdfRes.ok) throw new Error(`pdf ${chart.pdf} HTTP ${pdfRes.status}`);
    const analyzeRes = await fetch(
      `${API_BASE}/aviation/charts/analyze/${activeCycle}/${chart.pdf}?ident=LGC&code=${encodeURIComponent(chart.code)}`,
      { method: 'POST' },
    );
    const analyzeBody = (await analyzeRes.json()) as { data?: { symbols?: unknown[] }; message?: string };
    if (!analyzeRes.ok) throw new Error(`analyze ${chart.pdf}: ${analyzeBody.message ?? analyzeRes.status}`);
    console.log(`${chart.code} ${chart.pdf}: symbols=${analyzeBody.data?.symbols?.length ?? 0}`);
  }
}

async function viaLocal() {
  const charts = new FaaChartsService();
  const prisma = new AviationPrismaService();
  const vision = new VisionConfigStore();
  const analyze = new ChartAnalyzeService(prisma, charts, vision);
  await prisma.$connect();
  try {
    // Prefer airports that publish APD (LGC often has IAP/MIN only).
    for (const ident of ['AUO', 'LGC', 'PIM']) {
      const meta = await charts.getAirportCharts(ident);
      const pick = (code: string) => meta.charts.find((c) => c.code === code);
      const picked = [pick('APD'), pick('DP'), pick('IAP')].filter(Boolean).slice(0, 3);
      if (!picked.length) continue;
      for (const chart of picked) {
        await charts.getPdf(meta.cycle, chart!.pdf);
        const plate = await analyze.analyze(meta.cycle, chart!.pdf, ident, chart!.code);
        const sample = (plate?.symbols ?? []).slice(0, 6).map((s) => s.label).join(',');
        console.log(`${ident} ${chart!.code} ${chart!.pdf}: symbols=${plate?.symbols?.length ?? 0} sample=[${sample}]`);
      }
      return;
    }
    throw new Error('No APD/DP/IAP sample charts found');
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  const mode = process.env.CHART_SMOKE_MODE || 'local';
  if (mode === 'http') {
    await viaHttp();
  } else {
    await viaLocal();
  }
}

main().catch((e) => {
  console.error('[chart-smoke]', e.message);
  process.exit(1);
});