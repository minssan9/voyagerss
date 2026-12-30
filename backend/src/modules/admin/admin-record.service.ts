import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaClient as AirspaceClient } from '@prisma/client-airspace';
import { aiprPrisma, aviationPrisma, commonPrisma, consultingPrisma, investPrisma, workschdPrisma } from '../../config/prisma';
import { ConsultingContentService, CONTENT_LOCALES } from '../consulting/services/consulting-content.service';

export interface RecordField {
  name: string;
  type?: 'string' | 'text' | 'int' | 'float' | 'bool' | 'date' | 'password';
  required?: boolean;
  options?: string[];
  createOnly?: boolean;
}

interface RecordResource {
  module: string;
  idType: 'int' | 'string' | 'bigint';
  model: any;
  fields: RecordField[];
  idField?: string;
  orderBy?: string;
  readOnly?: boolean;
  note?: string;
  createDefaults?: () => Record<string, unknown>;
}

const req = (name: string, extra: Partial<RecordField> = {}): RecordField => ({ name, required: true, ...extra });
const opt = (name: string, extra: Partial<RecordField> = {}): RecordField => ({ name, ...extra });
const int = { type: 'int' } as const;
const float = { type: 'float' } as const;
const date = { type: 'date' } as const;
const bool = { type: 'bool' } as const;
const text = { type: 'text' } as const;

const airspacePrisma = new AirspaceClient();

const RESOURCES: Record<string, RecordResource> = {
  teams: {
    module: 'workschd', idType: 'int', model: workschdPrisma.team,
    fields: [req('name'), req('region'), opt('scheduleType'), opt('location')],
  },
  shops: {
    module: 'workschd', idType: 'int', model: workschdPrisma.shop,
    fields: [
      req('teamId', { type: 'int' }), req('name'), opt('district'), opt('address'), opt('phone'),
      opt('capacity', { type: 'int' }), opt('status', { options: ['ACTIVE', 'INACTIVE'] }),
    ],
  },
  funeralHomes: {
    module: 'workschd', idType: 'int', model: workschdPrisma.funeralHome,
    fields: [
      req('name'), req('region', { options: ['INCHEON', 'BUCHEON'] }), req('homeUrl'), req('listingUrl'),
      opt('district'), opt('address'), opt('phone'), opt('roomCount', { type: 'int' }),
      opt('hasScraper', { type: 'bool' }), opt('isActive', { type: 'bool' }),
    ],
  },
  terminals: {
    module: 'aviation', idType: 'string', model: aviationPrisma.navTerminal,
    fields: [req('id', { createOnly: true }), req('nameKo'), req('nameEn'), opt('airportCode')],
  },
  flightGates: {
    module: 'aviation', idType: 'int', model: aviationPrisma.navFlightGate,
    fields: [
      req('flightNumber'), req('airlineCode'), req('departureTime', { type: 'date' }), req('terminalId'),
      opt('destinationCode'), opt('gateNumber'), opt('counterNumbers'),
      opt('status', { options: ['SCHEDULED', 'BOARDING', 'DEPARTED', 'CANCELLED', 'DELAYED'] }),
    ],
  },
  issues: {
    module: 'aipr', idType: 'string', model: aiprPrisma.issue,
    fields: [
      req('title'), req('body', { type: 'text' }), opt('reporterEmail'), opt('repoFullName'), opt('baseBranch'),
      opt('status', { options: ['NEW', 'TRIAGED', 'QUEUED', 'PLAN_READY', 'BUILDING', 'PR_OPEN', 'MERGED', 'CLOSED', 'FAILED'] }),
    ],
  },
  allowedOrigins: {
    module: 'aipr', idType: 'string', model: aiprPrisma.allowedOrigin,
    fields: [req('origin'), req('appId')],
  },
  tasks: {
    module: 'workschd', idType: 'int', model: workschdPrisma.task,
    fields: [
      req('title'), req('teamId', int), req('shopId', int), req('createdBy', { ...int, createOnly: true }),
      req('workerCount', int), req('startDateTime', date), req('endDateTime', date),
      req('status', { options: ['OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED'] }), opt('description', text),
    ],
  },
  teamMembers: {
    module: 'workschd', idType: 'int', model: workschdPrisma.teamMember, orderBy: 'joinedAt',
    fields: [req('teamId', int), req('accountId', int), opt('role', { options: ['LEADER', 'MEMBER'] })],
  },
  funeralEvents: {
    module: 'workschd', idType: 'int', model: workschdPrisma.funeralEvent,
    createDefaults: () => ({ scrapedAt: new Date(), sourceHash: `admin-${randomUUID()}` }),
    fields: [
      req('funeralHomeId', int), req('deceasedName'), opt('roomNumber'), opt('chiefMourner'), opt('funeralDate'),
      opt('burialDate'), opt('burialPlace'), opt('religion'), opt('taskId', int),
    ],
  },
  floors: {
    module: 'aviation', idType: 'string', model: aviationPrisma.navFloor,
    fields: [req('id', { createOnly: true }), req('terminalId'), req('floorNumber', int), opt('mapSvgPath'), opt('mapImagePath')],
  },
  waypoints: {
    module: 'aviation', idType: 'string', model: aviationPrisma.navWaypoint,
    fields: [
      req('id', { createOnly: true }), req('terminalId'), req('floorNumber', int),
      req('type', { options: ['COUNTER', 'GATE', 'IMMIGRATION', 'SECURITY', 'ELEVATOR', 'ESCALATOR', 'ENTRANCE', 'INFO', 'TRANSIT', 'RESTROOM', 'RESTAURANT', 'SHOP', 'LOUNGE'] }),
      req('nameKo'), opt('nameEn'), req('mapX', int), req('mapY', int), opt('isAccessible', bool),
    ],
  },
  chartPlates: {
    module: 'aviation', idType: 'string', model: aviationPrisma.chartPlate,
    fields: [
      req('cycle'), req('pdf'), opt('ident'), opt('code'),
      opt('status', { options: ['PENDING', 'ANALYZING', 'READY', 'FAILED'] }),
    ],
  },
  runs: {
    module: 'aipr', idType: 'string', model: aiprPrisma.run,
    fields: [
      req('issueId', { createOnly: true }), req('kind', { options: ['PLAN', 'BUILD'] }),
      opt('status', { options: ['PENDING', 'RUNNING', 'SUCCESS', 'FAILED', 'CANCELLED'] }),
      opt('branchName'), opt('commitSha'), opt('prNumber', int), opt('prUrl'), opt('errorSummary', text),
    ],
  },
  gitProviders: {
    module: 'aipr', idType: 'int', model: aiprPrisma.gitProvider,
    note: '토큰은 저장만 되고 다시 표시되지 않습니다.',
    fields: [
      req('type', { options: ['GITHUB', 'GITLAB'] }), req('displayName'), req('baseUrl'),
      req('token', { type: 'password' }),
    ],
  },
  repositories: {
    module: 'aipr', idType: 'int', model: aiprPrisma.repository,
    fields: [
      req('providerId', int), req('remoteId'), req('fullName'), req('webUrl'), opt('defaultBranch'),
      opt('isPrivate', bool), opt('autoPilot', bool),
      opt('planRunner', { options: ['CLI', 'SDK'] }), opt('buildRunner', { options: ['CLI', 'SDK'] }),
      opt('description', text),
    ],
  },
  consultingPayments: {
    module: 'consulting', idType: 'int', model: consultingPrisma.consultingPayment, readOnly: true,
    note: '결제 금액과 상태는 결제사(Paddle)에서 받아오는 값이라 읽기 전용입니다.',
    fields: [
      opt('email'), opt('product'), opt('amount', int), opt('currency'), opt('status'), opt('billedAt', date),
      opt('quantity', int), opt('paddleTransactionId'),
    ],
  },
  consultingContent: {
    module: 'consulting', idType: 'string', model: consultingPrisma.consultingContent, idField: 'locale', orderBy: 'updatedAt',
    fields: [req('locale', { options: CONTENT_LOCALES, createOnly: true }), req('content', text)],
  },
  airspaceEvents: {
    module: 'airspace', idType: 'bigint', model: airspacePrisma.airspaceEvent, orderBy: 'occurredAt',
    fields: [
      req('sessionId'), req('type', { options: ['track_new', 'threat_up', 'track_lost'] }), req('trackId', int),
      req('occurredAt', date), opt('threat', { options: ['LOW', 'MEDIUM', 'HIGH'] }), opt('label'),
      opt('azimuth', float), opt('elevation', float), opt('rangeM', float),
    ],
  },
  productPrices: {
    module: 'platform', idType: 'int', model: commonPrisma.productPrice,
    fields: [
      req('module'), req('productCode'), req('productName'),
      req('billingPeriod', { options: ['MONTH', 'YEAR', 'ONE_TIME'] }),
      opt('unit', { options: ['EACH', 'HOUR'] }), opt('currency'), req('amount', { type: 'int' }),
      opt('trialDays', { type: 'int' }), opt('active', { type: 'bool' }), opt('sortOrder', { type: 'int' }),
    ],
  },
  feedback: {
    module: 'platform', idType: 'int', model: commonPrisma.feedback,
    fields: [
      opt('type', { options: ['BUG', 'IMPROVEMENT'] }), req('title'), req('content', { type: 'text' }),
      opt('pageUrl'), opt('status', { options: ['OPEN', 'IN_PROGRESS', 'DONE'] }),
    ],
  },
  investIndicators: {
    module: 'invest', idType: 'int', model: investPrisma.investIndicator, orderBy: 'sortOrder',
    fields: [
      req('code'), req('name'), opt('nameEn'),
      req('category', { options: ['COMMODITY', 'MONEY_SUPPLY', 'EQUITY_INDEX', 'CUSTOM'] }),
      req('sourceType', { options: ['YAHOO', 'FRED_CSV', 'FRED_API', 'ECOS', 'MANUAL'] }),
      req('sourceSymbol'),
      opt('frequency', { options: ['DAILY', 'WEEKLY', 'MONTHLY'] }),
      opt('unit'), opt('color'), opt('description', text), opt('sortOrder', int), opt('isActive', bool),
    ],
  },
  investIndicatorValues: {
    module: 'invest', idType: 'bigint', model: investPrisma.investIndicatorValue, orderBy: 'obsDate',
    fields: [
      req('indicatorId', int), req('obsDate', date), req('value', float),
      opt('isManual', bool), opt('note'),
    ],
  },
  investSyncLogs: {
    module: 'invest', idType: 'bigint', model: investPrisma.investSyncLog, orderBy: 'startedAt', readOnly: true,
    note: '동기화 실행 이력은 자동 기록되므로 읽기 전용입니다.',
    fields: [
      opt('indicatorId', int), opt('triggerType'), opt('status'),
      opt('fetchedCount', int), opt('upsertedCount', int), opt('message'), opt('startedAt', date),
    ],
  },
};

const DEFAULTED = new Set(['status', 'airportCode', 'baseBranch', 'unit', 'currency', 'sortOrder', 'type', 'role', 'defaultBranch', 'planRunner', 'buildRunner']);

export function parseRecordInput(fields: RecordField[], body: Record<string, unknown>, creating: boolean) {
  const data: Record<string, unknown> = {};
  for (const field of fields) {
    if (field.createOnly && !creating) continue;
    if (field.type === 'password' && !creating && !body?.[field.name]) continue;
    const raw = body?.[field.name];
    if (raw === undefined && !creating) continue;
    const empty = raw === undefined || raw === null || (typeof raw === 'string' && !raw.trim());
    if (empty) {
      if (field.required) throw new BadRequestException(`${field.name} is required`);
      if (field.type === 'bool' || DEFAULTED.has(field.name)) continue;
      data[field.name] = null;
      continue;
    }
    data[field.name] = parseValue(field, raw);
  }
  return data;
}

function parseValue(field: RecordField, raw: unknown) {
  const invalid = () => new BadRequestException(`${field.name} is invalid`);
  switch (field.type) {
    case 'int': {
      const value = Number(raw);
      if (typeof raw === 'boolean' || !Number.isInteger(value)) throw invalid();
      return value;
    }
    case 'float': {
      const value = Number(raw);
      if (typeof raw === 'boolean' || !Number.isFinite(value)) throw invalid();
      return value;
    }
    case 'bool':
      if (typeof raw !== 'boolean') throw invalid();
      return raw;
    case 'date': {
      const value = new Date(String(raw));
      if (Number.isNaN(value.getTime())) throw invalid();
      return value;
    }
    default: {
      if (typeof raw !== 'string') throw invalid();
      const value = raw.trim();
      if (field.options && !field.options.includes(value)) throw invalid();
      return value;
    }
  }
}

@Injectable()
export class AdminRecordService {
  constructor(private readonly content: ConsultingContentService) {}

  async describe() {
    const entries = Object.entries(RESOURCES);
    const present = await Promise.all(entries.map(([, resource]) => this.exists(resource)));
    return entries
      .filter((_, index) => present[index])
      .map(([key, { module, fields, readOnly, note }]) => ({ key, module, fields, readOnly: Boolean(readOnly), note }));
  }

  async list(key: string) {
    const resource = this.resource(key);
    const rows = await this.write(() => resource.model.findMany({
      select: this.select(resource), orderBy: { [resource.orderBy ?? 'createdAt']: 'desc' }, take: 500,
    }));
    return rows.map((row: any) => this.view(resource, row));
  }

  async get(key: string, id: string) {
    const resource = this.resource(key);
    const row = await this.write(() => resource.model.findUnique({ where: this.where(resource, id), select: this.select(resource) }));
    if (!row) throw new NotFoundException('Record not found');
    return this.view(resource, row);
  }

  async create(key: string, body: Record<string, unknown>, actor = '') {
    const resource = this.writable(key);
    const data: Record<string, unknown> = { ...resource.createDefaults?.(), ...this.input(key, resource, body, true) };
    if (key === 'consultingContent') {
      const locale = String(data.locale);
      if (await resource.model.findUnique({ where: { locale } })) throw new ConflictException('A record with the same value already exists');
      return this.saveContent(locale, data.content, actor);
    }
    return this.view(resource, await this.write(() => resource.model.create({ data, select: this.select(resource) })));
  }

  async update(key: string, id: string, body: Record<string, unknown>, actor = '') {
    const resource = this.writable(key);
    const data = this.input(key, resource, body, false);
    if (key === 'consultingContent') {
      await this.get(key, id);
      return this.saveContent(id, data.content, actor);
    }
    return this.view(resource, await this.write(() => resource.model.update({ where: this.where(resource, id), data, select: this.select(resource) })));
  }

  async remove(key: string, id: string) {
    const resource = this.writable(key);
    if (key === 'consultingContent') {
      await this.get(key, id);
      await this.content.reset(id);
      return;
    }
    await this.write(() => resource.model.delete({ where: this.where(resource, id), select: { [resource.idField ?? 'id']: true } }));
  }

  private input(key: string, resource: RecordResource, body: Record<string, unknown>, creating: boolean) {
    const data = parseRecordInput(resource.fields, body, creating);
    if (key === 'gitProviders' && typeof data.baseUrl === 'string') data.baseUrl = data.baseUrl.replace(/\/$/, '');
    return data;
  }

  private async saveContent(locale: string, raw: unknown, actor: string) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(String(raw ?? ''));
    } catch {
      throw new BadRequestException('content must be a JSON object');
    }
    await this.content.save(locale, parsed, actor);
    return this.get('consultingContent', locale);
  }

  private async exists(resource: RecordResource) {
    try {
      await resource.model.findFirst({ select: { [resource.idField ?? 'id']: true } });
      return true;
    } catch (error: any) {
      if (error?.code === 'P2021' || error?.code === 'P2022') return false;
      throw error;
    }
  }

  private resource(key: string) {
    if (!Object.prototype.hasOwnProperty.call(RESOURCES, key)) throw new NotFoundException('Unknown resource');
    return RESOURCES[key];
  }

  private writable(key: string) {
    const resource = this.resource(key);
    if (resource.readOnly) throw new BadRequestException(resource.note ?? 'This resource is read-only');
    return resource;
  }

  private select(resource: RecordResource) {
    const columns = resource.fields.filter((field) => field.type !== 'password').map((field) => [field.name, true]);
    return Object.fromEntries([[resource.idField ?? 'id', true], ...columns, [resource.orderBy ?? 'createdAt', true]]);
  }

  private view(resource: RecordResource, row: any) {
    const id = row[resource.idField ?? 'id'];
    return { ...row, id: typeof id === 'bigint' ? id.toString() : id };
  }

  private where(resource: RecordResource, id: string) {
    const field = resource.idField ?? 'id';
    if (resource.idType === 'string') return { [field]: id };
    if (!/^\d+$/.test(id)) throw new BadRequestException('Invalid id');
    return { [field]: resource.idType === 'bigint' ? BigInt(id) : Number(id) };
  }

  private async write(run: () => Promise<any>): Promise<any> {
    try {
      return await run();
    } catch (error: any) {
      if (error?.code === 'P2021' || error?.code === 'P2022') throw new NotFoundException('This table is not available');
      if (error?.code === 'P2025') throw new NotFoundException('Record not found');
      if (error?.code === 'P2002') throw new ConflictException('A record with the same value already exists');
      if (error?.code === 'P2003' || error?.code === 'P2014') {
        throw new ConflictException('Related records prevent this change');
      }
      if (error?.code === 'P2000') throw new BadRequestException('A value is too long');
      throw error;
    }
  }
}
