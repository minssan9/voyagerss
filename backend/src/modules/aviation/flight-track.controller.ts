import { Body, Controller, Get, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { FlightTrackService, type FlightTrackSource } from './flight-track.service';

@Controller('aviation/flight-track')
export class FlightTrackController {
  constructor(private readonly tracks: FlightTrackService) {}

  @Post()
  postTrack(@Body() body: Record<string, unknown>, @Res({ passthrough: true }) res: Response) {
    const source = body?.source as FlightTrackSource;
    if (source !== 'geo' && source !== 'tracker') {
      res.status(400);
      return { result: 'ERROR', message: 'source must be geo or tracker', data: null };
    }
    try {
      const data = this.tracks.ingest({
        source,
        lat: Number(body.lat),
        lon: Number(body.lon),
        heading: body.heading !== undefined ? Number(body.heading) : undefined,
        callsign: typeof body.callsign === 'string' ? body.callsign : undefined,
        ts: body.ts !== undefined ? Number(body.ts) : undefined,
      });
      return { result: 'SUCCESS', message: '', data };
    } catch (e: any) {
      res.status(400);
      return { result: 'ERROR', message: e.message, data: null };
    }
  }

  @Get('latest')
  getLatest(@Query('callsign') callsign: string | undefined, @Res({ passthrough: true }) res: Response) {
    const data = this.tracks.latest(callsign);
    if (!data) {
      res.status(404);
      return { result: 'ERROR', message: 'No track for callsign', data: null };
    }
    return { result: 'SUCCESS', message: '', data };
  }

  @Get('trail')
  getTrail(@Query('callsign') callsign: string | undefined, @Query('limit') limit?: string) {
    const data = this.tracks.trail(callsign, limit !== undefined ? Number(limit) : 200);
    return { result: 'SUCCESS', message: '', data };
  }
}