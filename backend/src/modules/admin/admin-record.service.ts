import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { aiprPrisma, aviationPrisma, commonPrisma, workschdPrisma } from '../../config/prisma';

export interface RecordField {
  name: string;
  type?: 'string' | 'text' | 'int' | 'bool' | 'date';
  required?: boolean;
  options?: string[];
  createOnly?: boolean;
}

interface RecordResource {
  module: string;
  idType: 'int' | 'string';
  model: any;
  fields: RecordField[];
}

const req = (name: string, extra: Partial<RecordField> = {}): RecordField => ({ name, required: true, ...extra });
const opt = (name: string, extra: Partial<RecordField> = {}): RecordField => ({ name, ...extra });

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
};

const DEFAULTED = new Set(['status', 'airportCode', 'baseBranch', 'unit', 'currency', 'sortOrder', 'type']);

export function parseRecordInput(fields: RecordField[], body: Record<string, unknown>, creating: boolean) {
  const data: Record<string, unknown> = {};
  for (const field of fields) {
    if (field.createOnly && !creating) continue;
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
  describe() {
    return Object.entries(RESOURCES).map(([key, { module, fields }]) => ({ key, module, fields }));
  }

  list(key: string) {
    const resource = this.resource(key);
    return resource.model.findMany({ select: this.select(resource), orderBy: { createdAt: 'desc' }, take: 500 });
  }

  async get(key: string, id: string) {
    const resource = this.resource(key);
    const row = await resource.model.findUnique({ where: { id: this.id(resource, id) }, select: this.select(resource) });
    if (!row) throw new NotFoundException('Record not found');
    return row;
  }

  create(key: string, body: Record<string, unknown>) {
    const resource = this.resource(key);
    const data = parseRecordInput(resource.fields, body, true);
    return this.write(() => resource.model.create({ data, select: this.select(resource) }));
  }

  update(key: string, id: string, body: Record<string, unknown>) {
    const resource = this.resource(key);
    const data = parseRecordInput(resource.fields, body, false);
    return this.write(() => resource.model.update({ where: { id: this.id(resource, id) }, data, select: this.select(resource) }));
  }

  async remove(key: string, id: string) {
    const resource = this.resource(key);
    await this.write(() => resource.model.delete({ where: { id: this.id(resource, id) }, select: { id: true } }));
  }

  private resource(key: string) {
    if (!Object.prototype.hasOwnProperty.call(RESOURCES, key)) throw new NotFoundException('Unknown resource');
    return RESOURCES[key];
  }

  private select(resource: RecordResource) {
    return Object.fromEntries([['id', true], ...resource.fields.map((field) => [field.name, true]), ['createdAt', true]]);
  }

  private id(resource: RecordResource, id: string) {
    if (resource.idType === 'string') return id;
    const value = Number(id);
    if (!Number.isInteger(value)) throw new BadRequestException('Invalid id');
    return value;
  }

  private async write<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error: any) {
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
