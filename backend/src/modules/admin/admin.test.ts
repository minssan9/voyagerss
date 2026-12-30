import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';

jest.mock('../../config/prisma', () => {
  const model = () => ({
    findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(),
    create: jest.fn(), update: jest.fn(), updateMany: jest.fn(), delete: jest.fn(),
  });
  const client = () => new Proxy({} as Record<string, any>, { get: (t, k: string) => (t[k] ??= model()) });
  return {
    workschdPrisma: client(),
    aviationPrisma: client(),
    aiprPrisma: client(),
    commonPrisma: client(),
    consultingPrisma: client(),
    investPrisma: client(),
    rbacPrisma: { $transaction: jest.fn() },
  };
});

jest.mock('@prisma/client-airspace', () => ({
  PrismaClient: class { airspaceEvent = { findFirst: jest.fn(), findMany: jest.fn(async () => [{ id: BigInt(5) }]), delete: jest.fn() }; },
}));

import { aiprPrisma, aviationPrisma, commonPrisma, consultingPrisma, workschdPrisma } from '../../config/prisma';
import { configService } from '../../config/config-service';
import { SuperAdminGuard } from '../rbac/guards/super-admin.guard';
import { JwtAuthGuard } from '../workschd/guards/jwt-auth.guard';
import { SystemConfigService } from '../workschd/services/SystemConfigService';
import { AdminController } from './admin.controller';
import { AdminRecordService, parseRecordInput } from './admin-record.service';
import { AdminUserService } from './admin-user.service';
import { AdminConfigService } from './admin-config.service';

const mock = (fn: unknown) => fn as jest.Mock;

beforeEach(() => jest.clearAllMocks());

it('guards every admin endpoint with SUPER_ADMIN', () => {
  expect(Reflect.getMetadata(GUARDS_METADATA, AdminController)).toEqual([JwtAuthGuard, SuperAdminGuard]);
});

describe('AdminRecordService', () => {
  const content: any = { save: jest.fn(), reset: jest.fn() };
  const service = new AdminRecordService(content);

  it('keeps only declared fields and converts types', () => {
    const data = parseRecordInput(
      [{ name: 'name', required: true }, { name: 'capacity', type: 'int' }, { name: 'phone' }],
      { name: ' A ', capacity: '3', invitationHash: 'x' },
      true,
    );
    expect(data).toEqual({ name: 'A', capacity: 3, phone: null });
  });

  it('rejects missing, invalid and unknown input', async () => {
    expect(() => parseRecordInput([{ name: 'name', required: true }], {}, true)).toThrow(BadRequestException);
    expect(() => parseRecordInput([{ name: 's', options: ['A'] }], { s: 'B' }, false)).toThrow(BadRequestException);
    await expect(service.list('toString')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('never selects secret columns', async () => {
    for (const [key, model, column] of [
      ['teams', workschdPrisma.team, 'invitationHash'],
      ['feedback', commonPrisma.feedback, 'fileData'],
      ['gitProviders', aiprPrisma.gitProvider, 'token'],
    ] as const) {
      mock(model.findMany).mockResolvedValue([]);
      await service.list(key);
      expect(mock(model.findMany).mock.calls[0][0].select).not.toHaveProperty(column);
    }
  });

  it('keeps the git provider token when an update leaves it empty', () => {
    const fields = [{ name: 'token', type: 'password' as const, required: true }];
    expect(parseRecordInput(fields, { token: '' }, false)).toEqual({});
    expect(parseRecordInput(fields, { token: 'abc' }, true)).toEqual({ token: 'abc' });
  });

  it('refuses writes to consulting payments', async () => {
    await expect(service.create('consultingPayments', { amount: 1 })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.update('consultingPayments', '1', { status: 'REFUNDED' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.remove('consultingPayments', '1')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('hides resources whose table is missing', async () => {
    mock(aviationPrisma.chartPlate.findFirst).mockRejectedValue({ code: 'P2021' });
    const keys = (await service.describe()).map((r) => r.key);
    expect(keys).toContain('tasks');
    expect(keys).not.toContain('chartPlates');
  });

  it('serializes bigint ids', async () => {
    expect(await service.list('airspaceEvents')).toEqual([{ id: '5' }]);
  });

  it('saves consulting content through its service', async () => {
    mock(consultingPrisma.consultingContent.findUnique).mockResolvedValue({ locale: 'ko', content: '{}' });
    await expect(service.update('consultingContent', 'ko', { content: 'nope' })).rejects.toBeInstanceOf(BadRequestException);
    await service.update('consultingContent', 'ko', { content: '{"a":1}' }, 'me');
    expect(content.save).toHaveBeenCalledWith('ko', { a: 1 }, 'me');
  });

  it('maps relation errors to conflicts', async () => {
    mock(workschdPrisma.team.delete).mockRejectedValue({ code: 'P2014' });
    await expect(service.remove('teams', '1')).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('AdminUserService', () => {
  const user = { id: 'u1', email: 'a@b.c', displayName: 'A', status: 'ACTIVE', moduleLinks: [{ module: 'workschd', subjectId: '7' }] };
  const prisma: any = {
    user: { findMany: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn(), delete: jest.fn() },
    oauthAccount: { deleteMany: jest.fn() },
    moduleLink: { deleteMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const rbac: any = { subjectRole: { findMany: jest.fn(async () => []), deleteMany: jest.fn() } };
  const identity: any = { signup: jest.fn() };
  const service = new AdminUserService(prisma, identity, rbac);

  beforeEach(() => {
    prisma.user.findUnique.mockResolvedValue(user);
    prisma.user.findMany.mockResolvedValue([user]);
  });

  it('lists users without password hashes', async () => {
    const [row] = await service.list();
    expect(prisma.user.findMany.mock.calls[0][0].select.passwordHash).toBeUndefined();
    expect(row.modules).toEqual(['workschd']);
  });

  it('reports duplicate signups as conflicts', async () => {
    identity.signup.mockRejectedValue({ status: 409 });
    await expect(service.create({ email: 'a@b.c', displayName: 'A', password: 'password1' })).rejects.toBeInstanceOf(ConflictException);
  });

  it('syncs status to the linked workschd account', async () => {
    await service.update('u1', { status: 'INACTIVE' }, 'admin');
    expect(mock(workschdPrisma.account.updateMany).mock.calls[0][0]).toMatchObject({ where: { accountId: 7 }, data: { status: 'INACTIVE' } });
  });

  it('blocks self deletion and removes role assignments on delete', async () => {
    await expect(service.remove('u1', 'u1')).rejects.toBeInstanceOf(BadRequestException);
    await service.remove('u1', 'admin');
    expect(rbac.subjectRole.deleteMany).toHaveBeenCalledWith({ where: { subjectId: { in: ['u1', 'off:u1'] } } });
    expect(prisma.user.delete).toHaveBeenCalledWith({ where: { id: 'u1' } });
  });
});

describe('AdminConfigService', () => {
  const config = new SystemConfigService();
  const service = new AdminConfigService(config);
  const row = (key: string, category: string, isEncrypted = false) => ({ key, category, isEncrypted, description: null });

  it('masks secrets and hides internal keys', async () => {
    jest.spyOn(configService, 'get').mockReturnValue('plain');
    mock(commonPrisma.systemConfig.findMany).mockResolvedValue([
      row('SMTP_HOST', 'smtp'), row('DART_API_KEY', 'finance'), row('MY_TOKEN', 'custom'),
      row('JWT_SECRET', 'jwt'), row('INTERNAL', 'general'),
    ]);
    const rows = await service.list();
    expect(rows.map((r) => [r.key, r.value])).toEqual([
      ['SMTP_HOST', 'plain'], ['DART_API_KEY', '********'], ['MY_TOKEN', '********'],
    ]);
  });

  it('encrypts new secret-looking custom keys and refuses reserved ones', async () => {
    const upsert = jest.spyOn(config, 'upsertConfig').mockResolvedValue();
    mock(commonPrisma.systemConfig.findUnique).mockResolvedValue(null);
    await service.create({ key: 'MY_API_KEY', value: 'v' }, 'me');
    expect(upsert.mock.calls[0][2]).toMatchObject({ isEncrypted: true, category: 'custom' });
    await expect(service.create({ key: 'JWT_SECRET' }, 'me')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.create({ key: 'WORKSCHD_X' }, 'me')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('keeps a stored secret when the mask is sent back', async () => {
    const upsert = jest.spyOn(config, 'upsertConfig').mockResolvedValue();
    mock(commonPrisma.systemConfig.findUnique).mockResolvedValue(row('MY_TOKEN', 'custom', true));
    await service.update('MY_TOKEN', { value: '********', description: 'd' }, 'me');
    expect(upsert).not.toHaveBeenCalled();
  });
});
