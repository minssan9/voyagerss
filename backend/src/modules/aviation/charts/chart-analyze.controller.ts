import { Body, Controller, Get, Param, Post, Put, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { isValidCycle, isValidPdfName } from '../faa-charts.service';
import { ChartAnalyzeService } from './chart-analyze.service';

@Controller('aviation/charts')
export class ChartAnalyzeController {
  constructor(private readonly analyze: ChartAnalyzeService) {}

  @Post('analyze/:cycle/:pdf')
  async postAnalyze(
    @Param('cycle') cycle: string,
    @Param('pdf') pdf: string,
    @Query('ident') ident: string | undefined,
    @Query('code') code: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!isValidCycle(cycle) || !isValidPdfName(pdf)) {
      res.status(400);
      return { result: 'ERROR', message: 'Invalid chart', data: null };
    }
    try {
      const data = await this.analyze.analyze(cycle, pdf, ident, code);
      return { result: 'SUCCESS', message: '', data };
    } catch (e: any) {
      res.status(502);
      return { result: 'ERROR', message: e.message, data: null };
    }
  }

  @Get('plates/:cycle/:pdf')
  async getPlate(@Param('cycle') cycle: string, @Param('pdf') pdf: string, @Res({ passthrough: true }) res: Response) {
    if (!isValidCycle(cycle) || !isValidPdfName(pdf)) {
      res.status(400);
      return { result: 'ERROR', message: 'Invalid chart', data: null };
    }
    const data = await this.analyze.getPlate(cycle, pdf);
    if (!data) {
      res.status(404);
      return { result: 'ERROR', message: 'Plate not found', data: null };
    }
    return { result: 'SUCCESS', message: '', data };
  }

  @Put('plates/:cycle/:pdf/georef')
  async putGeoref(
    @Param('cycle') cycle: string,
    @Param('pdf') pdf: string,
    @Body() body: { corners?: unknown; notes?: string },
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!isValidCycle(cycle) || !isValidPdfName(pdf)) {
      res.status(400);
      return { result: 'ERROR', message: 'Invalid chart', data: null };
    }
    try {
      const data = await this.analyze.putGeoref(cycle, pdf, body?.corners, body?.notes);
      return { result: 'SUCCESS', message: '', data };
    } catch (e: any) {
      res.status(400);
      return { result: 'ERROR', message: e.message, data: null };
    }
  }
}