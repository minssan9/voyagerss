import { Injectable } from '@nestjs/common';

export type FlightTrackSource = 'geo' | 'tracker';

export interface FlightTrackPoint {
  source: FlightTrackSource;
  lat: number;
  lon: number;
  heading?: number;
  callsign?: string;
  ts: number;
}

@Injectable()
export class FlightTrackService {
  private readonly maxPerCallsign = 500;
  private readonly buffers = new Map<string, FlightTrackPoint[]>();
  private latestByCallsign = new Map<string, FlightTrackPoint>();

  ingest(input: {
    source: FlightTrackSource;
    lat: number;
    lon: number;
    heading?: number;
    callsign?: string;
    ts?: number;
  }): FlightTrackPoint {
    if (!Number.isFinite(input.lat) || !Number.isFinite(input.lon)) {
      throw new Error('lat and lon must be finite numbers');
    }
    const callsign = (input.callsign?.trim() || 'UNKNOWN').toUpperCase();
    const point: FlightTrackPoint = {
      source: input.source,
      lat: input.lat,
      lon: input.lon,
      heading: input.heading,
      callsign,
      ts: input.ts ?? Date.now(),
    };
    const buf = this.buffers.get(callsign) ?? [];
    buf.push(point);
    if (buf.length > this.maxPerCallsign) {
      buf.splice(0, buf.length - this.maxPerCallsign);
    }
    this.buffers.set(callsign, buf);
    this.latestByCallsign.set(callsign, point);
    return point;
  }

  latest(callsign?: string): FlightTrackPoint | null {
    const key = (callsign?.trim() || 'UNKNOWN').toUpperCase();
    return this.latestByCallsign.get(key) ?? null;
  }

  trail(callsign?: string, limit = 200): FlightTrackPoint[] {
    const key = (callsign?.trim() || 'UNKNOWN').toUpperCase();
    const safeLimit = Math.min(200, Math.max(1, Math.trunc(limit) || 200));
    const buf = this.buffers.get(key) ?? [];
    return buf.slice(-safeLimit);
  }
}