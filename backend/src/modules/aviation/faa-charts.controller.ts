import { Controller, Get, Param, Query, Res } from '@nestjs/common';
import { Readable } from 'node:stream';
import type { ReadableStream } from 'node:stream/web';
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

  /** Same-origin pass-through so phones can open/download FAA PDFs (aeronav.faa.gov sends no CORS headers). */
  @Get('pdf/:cycle/:pdf')
  async getPdf(@Param('cycle') cycle: string, @Param('pdf') pdf: string, @Query('download') download: string, @Res() res: Response) {
    if (!isValidCycle(cycle) || !isValidPdfName(pdf)) {
      res.status(400).json({ result: 'ERROR', message: 'Invalid chart', data: null });
      return;
    }
    try {
      const upstream = await this.svc.fetchPdf(cycle, pdf);
      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status === 404 ? 404 : 502).json({ result: 'ERROR', message: `FAA returned ${upstream.status}`, data: null });
        return;
      }
      res.removeHeader('Content-Security-Policy');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `${download ? 'attachment' : 'inline'}; filename="${cycle}_${pdf.toUpperCase()}"`);
      // PDFs never change within a cycle.
      res.setHeader('Cache-Control', 'public, max-age=86400');
      const length = upstream.headers.get('content-length');
      if (length) res.setHeader('Content-Length', length);
      Readable.fromWeb(upstream.body as ReadableStream).pipe(res);
    } catch (e: any) {
      res.status(502).json({ result: 'ERROR', message: e.message, data: null });
    }
  }
}
