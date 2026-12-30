import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvestPrismaService } from '../../../prisma/invest-prisma.service';
import type {
  CreateIndicatorDto,
  UpdateIndicatorDto,
  UpsertIndicatorValueDto,
} from '../dto/invest.dto';

function toIsoDate(d: Date | string): string {
  if (typeof d === 'string') return d.slice(0, 10);
  return d.toISOString().slice(0, 10);
}

function parseUtcDate(iso: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    throw new BadRequestException(`Invalid date format: ${iso} (expected YYYY-MM-DD)`);
  }
  const parsed = new Date(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`Invalid date: ${iso}`);
  }
  return parsed;
}

@Injectable()
export class InvestIndicatorService {
  constructor(private readonly prisma: InvestPrismaService) {}

  async listIndicators(includeInactive = true) {
    const indicators = await this.prisma.investIndicator.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      include: {
        _count: { select: { values: true } },
      },
    });

    const latestRows = await this.prisma.investIndicatorValue.groupBy({
      by: ['indicatorId'],
      _max: { obsDate: true },
      _min: { obsDate: true },
    });
    const dateRangeById = new Map(
      latestRows.map((r) => [
        r.indicatorId,
        {
          minDate: r._min.obsDate ? toIsoDate(r._min.obsDate) : null,
          maxDate: r._max.obsDate ? toIsoDate(r._max.obsDate) : null,
        },
      ]),
    );

    return indicators.map((ind) => {
      const range = dateRangeById.get(ind.id);
      return {
        id: ind.id,
        code: ind.code,
        name: ind.name,
        nameEn: ind.nameEn,
        category: ind.category,
        sourceType: ind.sourceType,
        sourceSymbol: ind.sourceSymbol,
        frequency: ind.frequency,
        unit: ind.unit,
        color: ind.color,
        description: ind.description,
        sortOrder: ind.sortOrder,
        isActive: ind.isActive,
        lastSyncedAt: ind.lastSyncedAt ? ind.lastSyncedAt.toISOString() : null,
        lastSyncStatus: ind.lastSyncStatus,
        lastSyncCount: ind.lastSyncCount,
        lastSyncError: ind.lastSyncError,
        observationCount: ind._count.values,
        earliestDate: range?.minDate ?? null,
        latestDate: range?.maxDate ?? null,
        createdAt: ind.createdAt.toISOString(),
        updatedAt: ind.updatedAt.toISOString(),
      };
    });
  }

  async getIndicator(id: number) {
    const ind = await this.prisma.investIndicator.findUnique({
      where: { id },
      include: { _count: { select: { values: true } } },
    });
    if (!ind) throw new NotFoundException(`Indicator ${id} not found`);
    return {
      ...ind,
      observationCount: ind._count.values,
      lastSyncedAt: ind.lastSyncedAt ? ind.lastSyncedAt.toISOString() : null,
      createdAt: ind.createdAt.toISOString(),
      updatedAt: ind.updatedAt.toISOString(),
    };
  }

  async createIndicator(dto: CreateIndicatorDto) {
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.investIndicator.findUnique({ where: { code } });
    if (existing) {
      throw new ConflictException(`Indicator with code "${code}" already exists`);
    }

    const created = await this.prisma.investIndicator.create({
      data: {
        code,
        name: dto.name.trim(),
        nameEn: dto.nameEn?.trim() || null,
        category: dto.category,
        sourceType: dto.sourceType,
        sourceSymbol: dto.sourceSymbol.trim(),
        frequency: dto.frequency ?? 'DAILY',
        unit: dto.unit?.trim() ?? '',
        color: dto.color?.trim() || '#2563EB',
        description: dto.description?.trim() || null,
        sortOrder: dto.sortOrder ?? 100,
        isActive: dto.isActive ?? true,
      },
    });
    return this.getIndicator(created.id);
  }

  async updateIndicator(id: number, dto: UpdateIndicatorDto) {
    await this.ensureExists(id);
    await this.prisma.investIndicator.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.nameEn !== undefined ? { nameEn: dto.nameEn?.trim() || null } : {}),
        ...(dto.category !== undefined ? { category: dto.category } : {}),
        ...(dto.sourceType !== undefined ? { sourceType: dto.sourceType } : {}),
        ...(dto.sourceSymbol !== undefined ? { sourceSymbol: dto.sourceSymbol.trim() } : {}),
        ...(dto.frequency !== undefined ? { frequency: dto.frequency } : {}),
        ...(dto.unit !== undefined ? { unit: dto.unit.trim() } : {}),
        ...(dto.color !== undefined ? { color: dto.color.trim() || '#2563EB' } : {}),
        ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    return this.getIndicator(id);
  }

  async deleteIndicator(id: number) {
    await this.ensureExists(id);
    await this.prisma.investIndicator.delete({ where: { id } });
  }

  async listValues(
    indicatorId: number,
    options: { from?: string; to?: string; limit?: number } = {},
  ) {
    await this.ensureExists(indicatorId);
    const take = Math.min(Math.max(Number(options.limit) || 200, 1), 2000);
    const where: any = { indicatorId };
    if (options.from || options.to) {
      where.obsDate = {};
      if (options.from) where.obsDate.gte = parseUtcDate(options.from);
      if (options.to) where.obsDate.lte = parseUtcDate(options.to);
    }

    const rows = await this.prisma.investIndicatorValue.findMany({
      where,
      orderBy: { obsDate: 'desc' },
      take,
    });

    return rows.map((row) => ({
      id: row.id.toString(),
      indicatorId: row.indicatorId,
      obsDate: toIsoDate(row.obsDate),
      value: Number(row.value),
      sourceRawDate: row.sourceRawDate,
      isManual: row.isManual,
      note: row.note,
      updatedAt: row.updatedAt.toISOString(),
    }));
  }

  async upsertManualValue(indicatorId: number, dto: UpsertIndicatorValueDto) {
    await this.ensureExists(indicatorId);
    const obsDate = parseUtcDate(dto.obsDate);
    const saved = await this.prisma.investIndicatorValue.upsert({
      where: {
        indicatorId_obsDate: { indicatorId, obsDate },
      },
      create: {
        indicatorId,
        obsDate,
        value: dto.value,
        sourceRawDate: dto.obsDate,
        isManual: true,
        note: dto.note?.trim() || null,
      },
      update: {
        value: dto.value,
        isManual: true,
        note: dto.note?.trim() || null,
      },
    });

    return {
      id: saved.id.toString(),
      indicatorId: saved.indicatorId,
      obsDate: toIsoDate(saved.obsDate),
      value: Number(saved.value),
      sourceRawDate: saved.sourceRawDate,
      isManual: saved.isManual,
      note: saved.note,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async deleteValue(indicatorId: number, valueId: string) {
    if (!/^\d+$/.test(valueId)) {
      throw new BadRequestException('Invalid valueId');
    }
    const id = BigInt(valueId);
    const existing = await this.prisma.investIndicatorValue.findUnique({ where: { id } });
    if (!existing || existing.indicatorId !== indicatorId) {
      throw new NotFoundException('Observation value not found');
    }
    await this.prisma.investIndicatorValue.delete({ where: { id } });
  }

  private async ensureExists(id: number) {
    const found = await this.prisma.investIndicator.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!found) throw new NotFoundException(`Indicator ${id} not found`);
  }
}
