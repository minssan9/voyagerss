import { Controller, Get, Param, Post, Res, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { mkdir } from 'node:fs/promises';
import { diskStorage } from 'multer';
import { RequirePermission } from '../rbac/decorators/require-permission.decorator';
import { RbacGuard } from '../rbac/guards/rbac.guard';
import { JwtAuthGuard } from '../workschd/guards/jwt-auth.guard';
import { MAX_PHOTO_BYTES, MAX_PHOTOS, scanIncomingDir, ScanInputError, ScanService } from './scan.service';
import { failure, success } from './vision.types';

// Streams photos to disk (a scan can be >1 GB); ScanService.create moves or deletes them.
const upload = FilesInterceptor('photos', MAX_PHOTOS, {
  limits: { fileSize: MAX_PHOTO_BYTES },
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      let dir: string;
      try {
        dir = scanIncomingDir();
      } catch (e: any) {
        return cb(e, '');
      }
      mkdir(dir, { recursive: true }).then(() => cb(null, dir), (e) => cb(e, ''));
    },
  }),
});

@Controller('vision/scans')
export class ScanController {
  constructor(private readonly svc: ScanService) {}

  @Get()
  @RequirePermission('vision:api:scan:read')
  @UseGuards(JwtAuthGuard, RbacGuard)
  async list() {
    return success(await this.svc.list());
  }

  @Post()
  @RequirePermission('vision:api:scan:write')
  @UseGuards(JwtAuthGuard, RbacGuard)
  @UseInterceptors(upload)
  async create(@UploadedFiles() files: { path: string }[] | undefined, @Res({ passthrough: true }) res: Response) {
    try {
      return success(await this.svc.create((files ?? []).map((f) => f.path)));
    } catch (e: any) {
      if (!(e instanceof ScanInputError)) throw e;
      res.status(400);
      return failure(e.message);
    }
  }

  @Get(':id')
  @RequirePermission('vision:api:scan:read')
  @UseGuards(JwtAuthGuard, RbacGuard)
  async get(@Param('id') id: string, @Res({ passthrough: true }) res: Response) {
    const scan = await this.svc.get(id);
    if (!scan) res.status(404);
    return scan ? success(scan) : failure('Scan not found');
  }

  /** Unauthenticated on purpose: AR Quick Look (<a rel="ar">) cannot send a bearer token. The random UUID is the capability. */
  @Get(':id/files/:name')
  download(@Param('id') id: string, @Param('name') name: string, @Res() res: Response) {
    const path = this.svc.filePath(id, name);
    if (!path) {
      res.status(404).json(failure('File not found'));
      return;
    }
    res.removeHeader('Content-Security-Policy');
    res.type(name.endsWith('.usdz') ? 'model/vnd.usdz+zip' : 'application/zip');
    if (name.endsWith('.zip')) res.attachment(`scan-${id.slice(0, 8)}.zip`);
    res.sendFile(path, (err: any) => {
      if (err && !res.headersSent) res.status(err.code === 'ENOENT' ? 404 : 500).json(failure('File not found'));
    });
  }
}
