import http from 'node:http';
import { AddressInfo } from 'node:net';
import { INestApplication, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import jwt from 'jsonwebtoken';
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
import { AIRSPACE_HISTORY_REPO } from './airspace-history.service';
import { AirspaceController } from './airspace.controller';
import { AirspaceModule } from './airspace.module';

const READ = 'vision:api:airspace:read';
const READ_ROUTES = [
  'status',
  'events',
  'history/events',
  'history/tracks',
  'camera/latest.jpg',
  'camera/stream',
  'stream',
];
// Device routes check X-Airspace-Token; gimbal checks login only.
const OTHER_ROUTES = ['post ingest', 'post frame', 'post gimbal'];

// subjectId → role. "outsider" only has a role in another module.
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

const JPEG = Buffer.from([0xff, 0xd8, 1, 0xff, 0xd9]);
const SNAPSHOT = JSON.stringify({ sessionId: 's1', ts: 1, gimbal: { pan: 0, tilt: 0, targetId: null }, tracks: [] });

describe('/api/airspace access control', () => {
  let app: INestApplication;
  let port: number;
  const env = { token: process.env.AIRSPACE_INGEST_TOKEN, jobs: process.env.BACKGROUND_JOBS_ENABLED };

  beforeAll(async () => {
    process.env.BACKGROUND_JOBS_ENABLED = 'false';
    process.env.AIRSPACE_INGEST_TOKEN = 'tok';
    const mod = await Test.createTestingModule({
      imports: [PrismaModule, AirspaceModule],
      providers: [JwtStrategy, IdentityPrismaService],
    })
      .overrideProvider(RbacPrismaService).useValue(rbacPrisma)
      .overrideProvider(IdentityPrismaService).useValue(identityPrisma)
      .overrideProvider(WorkschdPrismaService).useValue({})
      .overrideProvider(AviationPrismaService).useValue({})
      .overrideProvider(AiprPrismaService).useValue({})
      .overrideProvider(InvestPrismaService).useValue({})
      .overrideProvider(AIRSPACE_HISTORY_REPO).useValue(null)
      .compile();
    app = mod.createNestApplication({ logger: false });
    await app.listen(0, '127.0.0.1');
    port = (app.getHttpServer().address() as AddressInfo).port;
  });
  afterAll(async () => {
    await app?.close();
    for (const [key, value] of [['AIRSPACE_INGEST_TOKEN', env.token], ['BACKGROUND_JOBS_ENABLED', env.jobs]] as const) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  // The two streams never end, so settle on the headers and hang up.
  const status = (method: string, path: string, headers: Record<string, string> = {}, body?: string | Buffer) =>
    new Promise<number>((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port, method, path: `/airspace/${path}`, headers }, (res) => {
        resolve(res.statusCode!);
        res.on('error', () => undefined);
        req.destroy();
      });
      req.on('error', reject);
      req.end(body);
    });
  const as = (sub: string) => ({
    Authorization: `Bearer ${jwt.sign({ sub }, configService.get('JWT_SECRET', 'default_secret')!)}`,
  });
  const pushFrame = (headers: Record<string, string>) =>
    status('POST', 'frame', { 'Content-Type': 'image/jpeg', ...headers }, JPEG);
  const pushSnapshot = (headers: Record<string, string>) =>
    status('POST', 'ingest', { 'Content-Type': 'application/json', ...headers }, SNAPSHOT);

  it('covers every route and its permission', () => {
    const found = Object.getOwnPropertyNames(AirspaceController.prototype).flatMap((name) => {
      const handler = (AirspaceController.prototype as any)[name];
      const path = Reflect.getMetadata(PATH_METADATA, handler);
      if (name === 'constructor' || path === undefined) return [];
      const method = RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler)].toLowerCase();
      const code = Reflect.getMetadata(RBAC_PERMISSION_KEY, handler);
      return [code ? `${method} ${path} ${code}` : `${method} ${path}`];
    });
    expect(found.sort()).toEqual([...READ_ROUTES.map((r) => `get ${r} ${READ}`), ...OTHER_ROUTES].sort());
    expect(visionPermissions.map((p) => p.code)).toContain(READ);
  });

  it.each(READ_ROUTES)('GET %s: 401 anonymous, 403 without permission, passes with it', async (path) => {
    expect(await pushFrame({ 'X-Airspace-Token': 'tok' })).toBe(204);
    expect(await status('GET', path)).toBe(401);
    expect(await status('GET', path, { 'X-Airspace-Token': 'tok' })).toBe(401);
    expect(await status('GET', path, as('outsider'))).toBe(403);
    expect(await status('GET', path, as('viewer'))).toBe(200);
    expect(await status('GET', path, as('admin'))).toBe(200);
  });

  it('keeps the device routes on their own token', async () => {
    expect(await pushSnapshot({ 'X-Airspace-Token': 'tok' })).toBe(200);
    expect(await pushFrame({ 'X-Airspace-Token': 'tok' })).toBe(204);
    expect(await pushSnapshot(as('admin'))).toBe(401);
    expect(await pushFrame(as('admin'))).toBe(401);
  });

  it('keeps gimbal on login only', async () => {
    const send = (headers: Record<string, string> = {}) =>
      status('POST', 'gimbal', { 'Content-Type': 'application/json', ...headers }, '{"mode":"home"}');
    expect(await send()).toBe(401);
    expect(await send(as('outsider'))).toBe(200);
  });
});
