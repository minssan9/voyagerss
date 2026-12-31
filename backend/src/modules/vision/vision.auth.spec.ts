import { INestApplication, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { configService } from '../../config/config-service';
import { AiprPrismaService } from '../../prisma/aipr-prisma.service';
import { AviationPrismaService } from '../../prisma/aviation-prisma.service';
import { InvestPrismaService } from '../../prisma/invest-prisma.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { RbacPrismaService } from '../../prisma/rbac-prisma.service';
import { WorkschdPrismaService } from '../../prisma/workschd-prisma.service';
import { IdentityPrismaService } from '../identity/identity-prisma.service';
import { visionPermissions } from '../rbac/permissions';
import { RBAC_PERMISSION_KEY } from '../rbac/decorators/require-permission.decorator';
import { JwtStrategy } from '../workschd/strategies/jwt.strategy';
import { ScanController } from './scan.controller';
import { ScanService } from './scan.service';
import { VisionConfigStore } from './vision-config.store';
import { VisionController } from './vision.controller';
import { VisionModule } from './vision.module';
import { VisionService } from './vision.service';

type Method = 'get' | 'post' | 'put';
const ROUTES: [Method, string, string][] = [
  ['get', '/vision/config', 'vision:api:config:read'],
  ['put', '/vision/config', 'vision:api:config:write'],
  ['get', '/vision/cam/status', 'vision:api:cam:read'],
  ['get', '/vision/cam/stream', 'vision:api:cam:read'],
  ['get', '/vision/cam/snapshot', 'vision:api:cam:read'],
  ['post', '/vision/cam/frame', 'vision:api:cam:write'],
  ['get', '/vision/judge/health', 'vision:api:judge:read'],
  ['get', '/vision/judge/records', 'vision:api:judge:read'],
  ['get', '/vision/judge/records/:id', 'vision:api:judge:read'],
  ['get', '/vision/judge/images/:filename', 'vision:api:judge:read'],
  ['post', '/vision/judge/bool', 'vision:api:judge:write'],
  ['post', '/vision/judge/choice', 'vision:api:judge:write'],
  ['post', '/vision/judge/cam', 'vision:api:judge:write'],
  ['get', '/vision/scans', 'vision:api:scan:read'],
  ['post', '/vision/scans', 'vision:api:scan:write'],
  ['get', '/vision/scans/:id', 'vision:api:scan:read'],
];
const OPEN_ROUTES = ['get /vision/scans/:id/files/:name'];

// subjectId → role in the vision module. "outsider" only has a role in another module.
const ROLES: Record<string, { module: string; code: string }> = {
  viewer: { module: 'vision', code: 'VIEWER' },
  admin: { module: 'vision', code: 'ADMIN' },
  outsider: { module: 'workschd', code: 'VIEWER' },
};

const rbacPrisma = {
  subjectRole: {
    findMany: async ({ where }: any) => {
      const role = ROLES[where.subjectId];
      if (!role || (where.module && where.module !== role.module)) return [];
      return [{ roleId: role.code, role: { code: role.code } }];
    },
    findFirst: async () => null,
  },
  permission: { findUnique: async ({ where }: any) => ({ id: where.code }) },
  rolePermission: {
    findFirst: async ({ where }: any) => {
      const def = visionPermissions.find((p) => p.code === where.permissionId);
      return def?.defaultRoles?.some((r) => where.roleId.in.includes(r)) ? {} : null;
    },
  },
};
const identityPrisma = {
  user: { findUnique: async ({ where }: any) => ({ id: where.id, email: 'u@example.com', status: 'ACTIVE' }) },
  moduleLink: { findUnique: async () => null },
};

const ok = { result: 'SUCCESS', message: '', data: [] };
const image = { ok: true, contentType: 'image/jpeg', body: Buffer.from([0xff, 0xd8, 0xff, 0xd9]) };
const vision = {
  getCamStatus: jest.fn(async () => ok),
  pipeCamStream: jest.fn((res: any) => res.end()),
  postCamFrame: jest.fn(async () => ok),
  grabCamFrame: jest.fn(async () => image),
  getJudgeHealth: jest.fn(async () => ok),
  judgeBool: jest.fn(async () => ok),
  judgeChoice: jest.fn(async () => ok),
  judgeCamFrame: jest.fn(async () => ok),
  listJudgeRecords: jest.fn(async () => ok),
  getJudgeRecord: jest.fn(async () => ok),
  getJudgeImage: jest.fn(async () => image),
};
const config = { get: jest.fn(() => ({})), update: jest.fn(async () => ({})) };
const scans = { list: jest.fn(async () => []), create: jest.fn(async () => ({})), get: jest.fn(async () => ({})), filePath: jest.fn(() => null) };
const stubs = [...Object.values(vision), ...Object.values(config), ...Object.values(scans)];

function tokenFor(sub: string): string {
  return `Bearer ${jwt.sign({ sub }, configService.get('JWT_SECRET', 'default_secret')!)}`;
}

describe('/api/vision access control', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env.BACKGROUND_JOBS_ENABLED = 'false';
    const mod = await Test.createTestingModule({
      imports: [PrismaModule, VisionModule],
      providers: [JwtStrategy, IdentityPrismaService],
    })
      .overrideProvider(RbacPrismaService).useValue(rbacPrisma)
      .overrideProvider(IdentityPrismaService).useValue(identityPrisma)
      .overrideProvider(WorkschdPrismaService).useValue({})
      .overrideProvider(AviationPrismaService).useValue({})
      .overrideProvider(AiprPrismaService).useValue({})
      .overrideProvider(InvestPrismaService).useValue({})
      .overrideProvider(VisionService).useValue(vision)
      .overrideProvider(VisionConfigStore).useValue(config)
      .overrideProvider(ScanService).useValue(scans)
      .compile();
    app = mod.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    delete process.env.BACKGROUND_JOBS_ENABLED;
  });
  beforeEach(() => jest.clearAllMocks());

  const call = (method: Method, path: string, user?: string) => {
    const req = request(app.getHttpServer())[method](path.replace(/:\w+/, '1'));
    return user ? req.set('Authorization', tokenFor(user)) : req;
  };

  it('covers every route and its permission', () => {
    const found = [VisionController, ScanController].flatMap((controller) => {
      const base = Reflect.getMetadata(PATH_METADATA, controller);
      return Object.getOwnPropertyNames(controller.prototype).flatMap((name) => {
        const handler = (controller.prototype as any)[name];
        const path = Reflect.getMetadata(PATH_METADATA, handler);
        if (name === 'constructor' || path === undefined) return [];
        const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler)].toLowerCase();
        const url = `/${base}${path === '/' ? '' : `/${path}`}`;
        const code = Reflect.getMetadata(RBAC_PERMISSION_KEY, handler);
        return [code ? `${method} ${url} ${code}` : `${method} ${url}`];
      });
    });
    expect(found.sort()).toEqual([...ROUTES.map((r) => r.join(' ')), ...OPEN_ROUTES].sort());
    const declared = visionPermissions.map((p) => p.code);
    for (const [, , code] of ROUTES) expect(declared).toContain(code);
  });

  it.each(ROUTES)('%s %s: 401 anonymous, 403 without permission, passes with it', async (method, path) => {
    await call(method, path).expect(401);
    await call(method, path, 'outsider').expect(403);
    for (const stub of stubs) expect(stub).not.toHaveBeenCalled();

    const res = await call(method, path, 'admin');
    expect(res.status).toBe(method === 'post' ? 201 : 200);
    expect(stubs.some((stub) => stub.mock.calls.length > 0)).toBe(true);
  });

  it('lets a vision VIEWER read records but not run judgements or change settings', async () => {
    await call('get', '/vision/judge/records', 'viewer').expect(200);
    await call('post', '/vision/judge/bool', 'viewer').expect(403);
    await call('put', '/vision/config', 'viewer').expect(403);
  });

  it('keeps scan file downloads open for AR Quick Look', async () => {
    await call('get', '/vision/scans/:id/files/model.usdz').expect(404);
    expect(scans.filePath).toHaveBeenCalled();
  });
});
