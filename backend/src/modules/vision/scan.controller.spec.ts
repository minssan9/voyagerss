import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { RbacGuard } from '../rbac/guards/rbac.guard';
import { JwtAuthGuard } from '../workschd/guards/jwt-auth.guard';
import { ScanController } from './scan.controller';
import { MIN_PHOTOS, ScanService } from './scan.service';

const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(64)]);

describe('ScanController (HTTP)', () => {
  let app: INestApplication;
  let root: string;

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'scan-http-'));
    process.env.SCAN_STORAGE_DIR = root;
    const mod = await Test.createTestingModule({ controllers: [ScanController], providers: [ScanService] })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RbacGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = mod.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    delete process.env.SCAN_STORAGE_DIR;
    await rm(root, { recursive: true, force: true });
  });

  it('accepts a multipart HEIC upload and serves the finished model', async () => {
    let req = request(app.getHttpServer()).post('/vision/scans');
    for (let i = 0; i < MIN_PHOTOS; i++) req = req.attach('photos', heic, `IMG_${i}.HEIC`);
    const res = await req.expect(201);
    expect(res.body).toMatchObject({ result: 'SUCCESS', data: { state: 'queued', photos: MIN_PHOTOS } });
    const id = res.body.data.id;
    expect(await readdir(join(root, '.incoming'))).toEqual([]);

    const list = await request(app.getHttpServer()).get('/vision/scans').expect(200);
    expect(list.body.data.map((s: { id: string }) => s.id)).toEqual([id]);

    await request(app.getHttpServer()).get(`/vision/scans/${id}/files/model.zip`).expect(404);
    await writeFile(join(root, id, 'model.zip'), 'zip');
    const file = await request(app.getHttpServer()).get(`/vision/scans/${id}/files/model.zip`).expect(200);
    expect(file.headers['content-disposition']).toContain('attachment');
    await request(app.getHttpServer()).get(`/vision/scans/${id}/files/status.json`).expect(404);
  });

  it('rejects JPEG uploads with 400', async () => {
    let req = request(app.getHttpServer()).post('/vision/scans');
    for (let i = 0; i < MIN_PHOTOS; i++) req = req.attach('photos', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]), `IMG_${i}.jpg`);
    const res = await req.expect(400);
    expect(res.body.message).toBe('Only HEIC photos are accepted');
    expect(await readdir(join(root, '.incoming'))).toEqual([]);
  });
});
