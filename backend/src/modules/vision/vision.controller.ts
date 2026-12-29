import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { VisionConfigStore } from './vision-config.store';
import { VisionService } from './vision.service';
import { CamJudgeInput, failure, success, UploadedImage, VisionEndpoints } from './vision.types';
import { tApi } from '../common/i18n-locale';

@Controller('vision')
export class VisionController {
  constructor(
    private readonly config: VisionConfigStore,
    private readonly svc: VisionService,
  ) {}

  @Get('config')
  getConfig() {
    return success(this.config.get());
  }

  @Put('config')
  async updateConfig(@Body() body: Partial<VisionEndpoints>) {
    try {
      const data = await this.config.update(body ?? {});
      return success(data, tApi('vision.saved'));
    } catch (error) {
      const message = error instanceof Error ? error.message : tApi('vision.saveFailed');
      return failure(message);
    }
  }

  @Get('cam/status')
  camStatus() {
    return this.svc.getCamStatus();
  }

  @Get('cam/stream')
  camStream(@Res() res: Response) {
    this.svc.pipeCamStream(res);
  }

  @Post('cam/frame')
  @UseInterceptors(FileInterceptor('image'))
  camFrame(@UploadedFile() file: UploadedImage | undefined) {
    return this.svc.postCamFrame(file);
  }

  @Get('cam/snapshot')
  async camSnapshot(@Res() res: Response) {
    const frame = await this.svc.grabCamFrame();
    if (!frame.ok) {
      res.status(200).json(failure(frame.message));
      return;
    }
    res.setHeader('Content-Type', frame.contentType);
    res.setHeader('Cache-Control', 'no-cache, no-store');
    res.send(frame.body);
  }

  @Get('judge/health')
  judgeHealth() {
    return this.svc.getJudgeHealth();
  }

  @Post('judge/bool')
  @UseInterceptors(FileInterceptor('image'))
  judgeBool(
    @UploadedFile() file: UploadedImage | undefined,
    @Body('question') question: string,
    @Body('save') save?: string,
  ) {
    return this.svc.judgeBool(file, question, save);
  }

  @Post('judge/choice')
  @UseInterceptors(FileInterceptor('image'))
  judgeChoice(
    @UploadedFile() file: UploadedImage | undefined,
    @Body('question') question: string,
    @Body('choices') choices: string,
    @Body('save') save?: string,
  ) {
    return this.svc.judgeChoice(file, question, choices, save);
  }

  @Post('judge/cam')
  judgeCam(@Body() body: CamJudgeInput) {
    return this.svc.judgeCamFrame(body ?? {});
  }

  @Get('judge/records')
  judgeRecords(@Query('limit') limit?: string) {
    const parsed = limit === undefined ? 50 : Number(limit);
    return this.svc.listJudgeRecords(parsed);
  }

  @Get('judge/records/:id')
  judgeRecord(@Param('id') id: string) {
    return this.svc.getJudgeRecord(id);
  }

  @Get('judge/images/:filename')
  async judgeImage(@Param('filename') filename: string, @Res() res: Response) {
    const result = await this.svc.getJudgeImage(filename);
    if (!result.ok) {
      res.status(200).json(failure(result.message));
      return;
    }
    res.setHeader('Content-Type', result.contentType);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.send(result.body);
  }
}
