import { Injectable, Logger } from '@nestjs/common';
import { ChartPlateStatus, ChartSymbolKind, Prisma } from '@prisma/client-aviation';
import { AviationPrismaService } from '../../../prisma/aviation-prisma.service';
import { VisionConfigStore } from '../../vision/vision-config.store';
import { FaaChartsService } from '../faa-charts.service';
import { parseJudgeSymbolsPayload, parseTesseractTsv, pctToPx, type PctSymbol } from './chart-utils';
import { KLGC_GEOREF_CORNERS } from './chart-georef.seed';

const SYMBOL_QUESTION =
  'List FAA chart navigation symbols as JSON array only: [{"kind":"fix|navaid|rwy|airport|other","label":"string","xPct":0-100,"yPct":0-100}] from image top-left.';

@Injectable()
export class ChartAnalyzeService {
  private readonly logger = new Logger(ChartAnalyzeService.name);

  constructor(
    private readonly prisma: AviationPrismaService,
    private readonly charts: FaaChartsService,
    private readonly visionConfig: VisionConfigStore,
  ) {}

  async analyze(cycle: string, pdf: string, ident?: string, code?: string) {
    const pdfName = pdf.toUpperCase();
    let plate = await this.prisma.chartPlate.upsert({
      where: { cycle_pdf: { cycle, pdf: pdfName } },
      create: { cycle, pdf: pdfName, ident: ident?.toUpperCase(), code, status: ChartPlateStatus.ANALYZING },
      update: { ident: ident?.toUpperCase() ?? undefined, code: code ?? undefined, status: ChartPlateStatus.ANALYZING },
    });

    try {
      const raster = await this.charts.ensureRaster(cycle, pdfName);
      const symbolsPct = await this.detectSymbols(raster.path);
      await this.prisma.chartSymbol.deleteMany({ where: { plateId: plate.id } });
      if (symbolsPct.length) {
        await this.prisma.chartSymbol.createMany({
          data: symbolsPct.map((s) => {
            const { pxX, pxY } = pctToPx(s.xPct, s.yPct, raster.width, raster.height);
            return {
              plateId: plate.id,
              kind: s.kind as ChartSymbolKind,
              label: s.label,
              pxX,
              pxY,
              conf: s.conf,
              meta: s.meta ? (s.meta as Prisma.InputJsonValue) : undefined,
            };
          }),
        });
      }
      plate = await this.prisma.chartPlate.update({
        where: { id: plate.id },
        data: {
          status: ChartPlateStatus.READY,
          rasterPath: raster.path,
          width: raster.width,
          height: raster.height,
          analyzedAt: new Date(),
        },
      });
      if (ident?.toUpperCase() === 'LGC' && !(await this.prisma.chartGeoref.findUnique({ where: { plateId: plate.id } }))) {
        await this.seedKlgcGeoref(plate.id);
      }
      return this.getPlate(cycle, pdfName);
    } catch (e: any) {
      plate = await this.prisma.chartPlate.update({
        where: { id: plate.id },
        data: { status: ChartPlateStatus.FAILED },
      });
      throw e;
    }
  }

  async getPlate(cycle: string, pdf: string) {
    const pdfName = pdf.toUpperCase();
    const plate = await this.prisma.chartPlate.findUnique({
      where: { cycle_pdf: { cycle, pdf: pdfName } },
      include: { symbols: true, georef: true },
    });
    return plate;
  }

  async putGeoref(cycle: string, pdf: string, corners: unknown, notes?: string) {
    const pdfName = pdf.toUpperCase();
    const plate = await this.prisma.chartPlate.findUnique({ where: { cycle_pdf: { cycle, pdf: pdfName } } });
    if (!plate) {
      throw new Error('Chart plate not found; run analyze first');
    }
    if (!Array.isArray(corners) || corners.length < 3) {
      throw new Error('corners must be an array of at least 3 {pxX,pxY,lat,lon} points');
    }
    const georef = await this.prisma.chartGeoref.upsert({
      where: { plateId: plate.id },
      create: { plateId: plate.id, corners: corners as Prisma.InputJsonValue, notes },
      update: { corners: corners as Prisma.InputJsonValue, notes },
    });
    return georef;
  }

  private async seedKlgcGeoref(plateId: string) {
    await this.prisma.chartGeoref.create({
      data: { plateId, corners: KLGC_GEOREF_CORNERS, notes: 'seed: KLGC approximate plate corners' },
    });
  }

  private async detectSymbols(rasterPath: string): Promise<PctSymbol[]> {
    try {
      const body = await this.callJudge(rasterPath);
      const parsed = parseJudgeSymbolsPayload(body);
      if (parsed.length) return parsed;
      if (body && typeof body === 'object' && 'probability' in (body as object)) {
        this.logger.warn('vision_judge returned probability-only; falling back to OCR');
      }
    } catch (e: any) {
      this.logger.warn(`vision_judge unavailable (${e.message}); falling back to OCR`);
    }
    return this.detectSymbolsOcr(rasterPath);
  }

  private async detectSymbolsOcr(rasterPath: string): Promise<PctSymbol[]> {
    try {
      const { execFile } = await import('node:child_process');
      const { promisify } = await import('node:util');
      const { loadImage } = await import('@napi-rs/canvas');
      const execFileAsync = promisify(execFile);
      const img = await loadImage(rasterPath);
      const { existsSync } = await import('node:fs');
      const tesseract = ['/opt/homebrew/bin/tesseract', '/usr/local/bin/tesseract', 'tesseract'].find(
        (p) => p === 'tesseract' || existsSync(p),
      )!;
      const { stdout } = await execFileAsync(tesseract, [rasterPath, 'stdout', 'tsv'], {
        timeout: 120_000,
        maxBuffer: 20 * 1024 * 1024,
      });
      const symbols = parseTesseractTsv(String(stdout), img.width, img.height);
      this.logger.log(`OCR symbols=${symbols.length} for ${rasterPath}`);
      return symbols;
    } catch (e: any) {
      this.logger.warn(`tesseract OCR failed (${e.message}); storing zero symbols`);
      return [];
    }
  }

  private async callJudge(imagePath: string): Promise<unknown> {
    const { readFile } = await import('node:fs/promises');
    const { basename } = await import('node:path');
    const bytes = await readFile(imagePath);
    const form = new FormData();
    form.append('image', new Blob([bytes], { type: 'image/png' }), basename(imagePath));
    form.append('question', SYMBOL_QUESTION);
    form.append('save', 'false');
    const base = this.visionConfig.get().judgeBaseUrl;
    const res = await fetch(`${base}/judge/bool`, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(180_000),
    });
    if (!res.ok) {
      throw new Error(`judge HTTP ${res.status}`);
    }
    return res.json();
  }
}