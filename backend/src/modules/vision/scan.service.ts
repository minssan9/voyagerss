import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, open, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Filesystem job queue shared with the host-side Mac mini worker (scan_worker/):
 *   <SCAN_STORAGE_DIR>/<id>/images/*.heic   uploaded photos
 *   <SCAN_STORAGE_DIR>/<id>/status.json     queued → processing → done | failed (worker updates it)
 *   <SCAN_STORAGE_DIR>/<id>/model.usdz      AR Quick Look preview
 *   <SCAN_STORAGE_DIR>/<id>/model.zip       OBJ + MTL + PNG textures for retouching
 */
export interface ScanStatus {
  id: string;
  state: 'queued' | 'processing' | 'done' | 'failed';
  photos: number;
  createdAt: string;
  updatedAt?: string;
  progress?: number;
  error?: string;
}

export const MIN_PHOTOS = 10;
export const MAX_PHOTOS = 300;
export const MAX_PHOTO_BYTES = 50 * 1024 * 1024;
export const SCAN_FILES = ['model.usdz', 'model.zip'] as const;

const HEIC_BRANDS = new Set(['heic', 'heix', 'heim', 'heis', 'mif1', 'msf1']);

/** ISO-BMFF header: bytes 4..8 = "ftyp", 8..12 = major brand. JPEGs re-encoded by Safari fail here. */
export function isHeic(head: Buffer): boolean {
  return head.length >= 12 && head.toString('latin1', 4, 8) === 'ftyp' && HEIC_BRANDS.has(head.toString('latin1', 8, 12));
}

export const isScanId = (id: string) => /^[0-9a-f-]{36}$/.test(id);

export class ScanInputError extends Error {}

const storageRoot = () => process.env.SCAN_STORAGE_DIR?.trim() || undefined;

/** Multer temp dir, inside the scan root so moving photos into a scan is a same-filesystem rename. */
export function scanIncomingDir(): string {
  const root = storageRoot();
  if (!root) throw new ScanInputError('SCAN_STORAGE_DIR is not configured');
  return join(root, '.incoming');
}

@Injectable()
export class ScanService {
  private readonly logger = new Logger(ScanService.name);

  /** Takes ownership of the multer temp files: moves them into a new scan or deletes them. */
  async create(paths: string[]): Promise<ScanStatus> {
    const root = storageRoot();
    try {
      if (!root) throw new ScanInputError('SCAN_STORAGE_DIR is not configured');
      if (paths.length < MIN_PHOTOS) throw new ScanInputError(`At least ${MIN_PHOTOS} photos are required`);
      for (const p of paths) {
        if (!isHeic(await readHead(p))) throw new ScanInputError('Only HEIC photos are accepted');
      }
      const id = randomUUID();
      const images = join(root, id, 'images');
      await mkdir(images, { recursive: true });
      await Promise.all(paths.map((p, i) => rename(p, join(images, `${String(i + 1).padStart(4, '0')}.heic`))));
      const status: ScanStatus = { id, state: 'queued', photos: paths.length, createdAt: new Date().toISOString() };
      // Written last: the worker only picks up directories whose status.json says queued.
      await writeAtomic(join(root, id, 'status.json'), JSON.stringify(status));
      this.logger.log(`Scan ${id} queued with ${paths.length} photos`);
      return status;
    } finally {
      await Promise.all(paths.map((p) => rm(p, { force: true })));
    }
  }

  async get(id: string): Promise<ScanStatus | undefined> {
    const root = storageRoot();
    if (!root || !isScanId(id)) return undefined;
    try {
      return { ...JSON.parse(await readFile(join(root, id, 'status.json'), 'utf8')), id };
    } catch (e: any) {
      if (e.code === 'ENOENT') return undefined;
      throw e;
    }
  }

  async list(): Promise<ScanStatus[]> {
    const root = storageRoot();
    if (!root) return [];
    const ids = (await readdir(root).catch(() => [] as string[])).filter(isScanId);
    const scans = (await Promise.all(ids.map((id) => this.get(id)))).filter((s): s is ScanStatus => !!s);
    return scans.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  filePath(id: string, name: string): string | undefined {
    const root = storageRoot();
    if (!root || !isScanId(id) || !(SCAN_FILES as readonly string[]).includes(name)) return undefined;
    return join(root, id, name);
  }
}

async function readHead(path: string): Promise<Buffer> {
  const fh = await open(path, 'r');
  try {
    const buf = Buffer.alloc(12);
    const { bytesRead } = await fh.read(buf, 0, 12, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await fh.close();
  }
}

async function writeAtomic(path: string, body: string) {
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile(tmp, body);
  await rename(tmp, path);
}
