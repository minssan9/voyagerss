import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { FaaChartsService, isValidCycle, isValidPdfName } from './faa-charts.service';

@Controller('aviation/charts')
export class FaaChartsController {
  constructor(private readonly svc: FaaChartsService) {}

  @Get('cycle')
  getCycle() {
    return { result: 'SUCCESS', message: '', data: this.svc.currentCycle() };
  }

  @Get('airports/:ident')
  async getAirportCharts(@Param('ident') ident: string, @Res({ passthrough: true }) res: Response) {
    if (!/^[A-Z0-9]{3,4}$/i.test(ident)) {
      res.status(400);
      return { result: 'ERROR', message: 'Invalid airport ident', data: null };
    }
    try {
      return { result: 'SUCCESS', message: '', data: await this.svc.getAirportCharts(ident.toUpperCase()) };
    } catch (e: any) {
      res.status(502);
      return { result: 'ERROR', message: `FAA d-TPP metadata unavailable: ${e.message}`, data: null };
    }
  }

  /** Same-origin pass-through (optionally cached in CHART_STORAGE_DIR) so phones can open/download FAA PDFs; aeronav.faa.gov sends no CORS headers. */
  @Get('pdf/:cycle/:pdf')
  async getPdf(@Param('cycle') cycle: string, @Param('pdf') pdf: string, @Query('download') download: string, @Res() res: Response) {
    if (!isValidCycle(cycle) || !isValidPdfName(pdf)) {
      res.status(400).json({ result: 'ERROR', message: 'Invalid chart', data: null });
      return;
    }
    try {
      const chart = await this.svc.getPdf(cycle, pdf);
      if ('status' in chart) {
        res.status(chart.status === 404 ? 404 : 502).json({ result: 'ERROR', message: `FAA returned ${chart.status}`, data: null });
        return;
      }
      res.removeHeader('Content-Security-Policy');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${cycle}_${pdf.toUpperCase()}"`);
      // PDFs never change within a cycle.
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.setHeader('X-Chart-Source', chart.source);
      res.send(chart.body);
    } catch (e: any) {
      res.status(502).json({ result: 'ERROR', message: e.message, data: null });
    }
  }

  @Get('raster/:cycle/:pdf')
  async getRaster(@Param('cycle') cycle: string, @Param('pdf') pdf: string, @Res() res: Response) {
    if (!isValidCycle(cycle) || !isValidPdfName(pdf)) {
      res.status(400).json({ result: 'ERROR', message: 'Invalid chart', data: null });
      return;
    }
    try {
      const raster = await this.svc.ensureRaster(cycle, pdf);
      res.removeHeader('Content-Security-Policy');
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.sendFile(raster.path);
    } catch (e: any) {
      res.status(502).json({ result: 'ERROR', message: e.message, data: null });
    }
  }
}
