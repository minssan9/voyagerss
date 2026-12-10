import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isHeic, MIN_PHOTOS, ScanInputError, ScanService } from './scan.service';

const heicHead = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(32)]);
const jpegHead = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);

describe('ScanService', () => {
  let root: string;
  const svc = new ScanService();

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'scan-'));
    process.env.SCAN_STORAGE_DIR = root;
  });
  afterEach(async () => {
    delete process.env.SCAN_STORAGE_DIR;
    await rm(root, { recursive: true, force: true });
  });

  async function uploads(n: number, head = heicHead) {
    return Promise.all(
      Array.from({ length: n }, async (_, i) => {
        const p = join(root, `upload-${i}`);
        await writeFile(p, head);
        return p;
      }),
    );
  }

  it('detects HEIC by ISO-BMFF brand', () => {
    expect(isHeic(heicHead)).toBe(true);
    expect(isHeic(jpegHead)).toBe(false);
    expect(isHeic(Buffer.from('short'))).toBe(false);
  });

  it('queues a scan and moves photos into it', async () => {
    const scan = await svc.create(await uploads(MIN_PHOTOS));
    expect(scan.state).toBe('queued');
    expect(await readdir(join(root, scan.id, 'images'))).toHaveLength(MIN_PHOTOS);
    expect(JSON.parse(await readFile(join(root, scan.id, 'status.json'), 'utf8')).state).toBe('queued');
    expect((await svc.list()).map((s) => s.id)).toEqual([scan.id]);
    expect(await svc.get(scan.id)).toMatchObject({ id: scan.id, photos: MIN_PHOTOS });
  });

  it('rejects non-HEIC uploads and deletes the temp files', async () => {
    const paths = await uploads(MIN_PHOTOS);
    await writeFile(paths[3], jpegHead);
    await expect(svc.create(paths)).rejects.toThrow('Only HEIC photos are accepted');
    expect(await readdir(root)).toEqual([]);
  });

  it('rejects too few photos', async () => {
    await expect(svc.create(await uploads(MIN_PHOTOS - 1))).rejects.toBeInstanceOf(ScanInputError);
    expect(await readdir(root)).toEqual([]);
  });

  it('only serves whitelisted files of valid ids', () => {
    const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
    expect(svc.filePath(id, 'model.zip')).toBe(join(root, id, 'model.zip'));
    expect(svc.filePath(id, '../status.json')).toBeUndefined();
    expect(svc.filePath('../etc', 'model.zip')).toBeUndefined();
  });
});
