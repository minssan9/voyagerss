import { FlightTrackService } from './flight-track.service';

describe('FlightTrackService ring buffer', () => {
  it('keeps only the most recent points up to the service cap', () => {
    const svc = new FlightTrackService();
    for (let i = 0; i < 510; i++) {
      svc.ingest({ source: 'geo', lat: 33 + i * 0.0001, lon: -84, callsign: 'N123', ts: i });
    }
    const trail = svc.trail('N123', 200);
    expect(trail).toHaveLength(200);
    expect(trail[0].ts).toBe(310);
    expect(trail[199].ts).toBe(509);
    expect(svc.latest('N123')?.ts).toBe(509);
  });

  it('isolates trails by callsign', () => {
    const svc = new FlightTrackService();
    svc.ingest({ source: 'tracker', lat: 1, lon: 2, callsign: 'A' });
    svc.ingest({ source: 'tracker', lat: 3, lon: 4, callsign: 'B' });
    expect(svc.trail('A')).toHaveLength(1);
    expect(svc.trail('B')[0].lat).toBe(3);
  });
});