import { Injectable, OnModuleInit } from '@nestjs/common';
import { configService } from '../../config/config-service';
import {
  DEFAULT_CAM_BASE_URL,
  DEFAULT_JUDGE_BASE_URL,
  normalizeBaseUrl,
  VisionEndpoints,
} from './vision.types';

function readBaseUrl(envValue: string | undefined, fallback: string): string {
  if (!envValue || !envValue.trim()) {
    return fallback;
  }
  try {
    return normalizeBaseUrl(envValue);
  } catch {
    return fallback;
  }
}

@Injectable()
export class VisionConfigStore implements OnModuleInit {
  private camBaseUrl = DEFAULT_CAM_BASE_URL;
  private judgeBaseUrl = DEFAULT_JUDGE_BASE_URL;

  onModuleInit(): void {
    this.refreshFromConfig();
  }

  private refreshFromConfig(): void {
    this.camBaseUrl = readBaseUrl(
      configService.get('VISION_CAM_BASE_URL') ?? process.env.VISION_CAM_BASE_URL,
      DEFAULT_CAM_BASE_URL,
    );
    this.judgeBaseUrl = readBaseUrl(
      configService.get('VISION_JUDGE_BASE_URL') ?? process.env.VISION_JUDGE_BASE_URL,
      DEFAULT_JUDGE_BASE_URL,
    );
  }

  get(): VisionEndpoints {
    this.refreshFromConfig();
    return {
      camBaseUrl: this.camBaseUrl,
      judgeBaseUrl: this.judgeBaseUrl,
    };
  }

  async update(input: Partial<VisionEndpoints>): Promise<VisionEndpoints> {
    if (input.camBaseUrl !== undefined) {
      this.camBaseUrl = normalizeBaseUrl(input.camBaseUrl);
      await configService.set('VISION_CAM_BASE_URL', this.camBaseUrl, {
        category: 'vision',
        description: 'vision_cam 서비스 base URL',
      });
    }
    if (input.judgeBaseUrl !== undefined) {
      this.judgeBaseUrl = normalizeBaseUrl(input.judgeBaseUrl);
      await configService.set('VISION_JUDGE_BASE_URL', this.judgeBaseUrl, {
        category: 'vision',
        description: 'vision_judge 서비스 base URL',
      });
    }
    return this.get();
  }
}