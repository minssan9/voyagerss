import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  INVEST_CATEGORIES,
  INVEST_FREQUENCIES,
  INVEST_SOURCE_TYPES,
} from '../invest.types';

const DATE_YYYY_MM_DD = /^\d{4}-\d{2}-\d{2}$/;

export class CreateIndicatorDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'code must contain only letters, digits, underscore, or hyphen' })
  code!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  nameEn?: string | null;

  @IsString()
  @IsIn(INVEST_CATEGORIES)
  category!: string;

  @IsString()
  @IsIn(INVEST_SOURCE_TYPES)
  sourceType!: string;

  @IsString()
  @MaxLength(120)
  sourceSymbol!: string;

  @IsOptional()
  @IsString()
  @IsIn(INVEST_FREQUENCIES)
  frequency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  unit?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateIndicatorDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  nameEn?: string | null;

  @IsOptional()
  @IsString()
  @IsIn(INVEST_CATEGORIES)
  category?: string;

  @IsOptional()
  @IsString()
  @IsIn(INVEST_SOURCE_TYPES)
  sourceType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  sourceSymbol?: string;

  @IsOptional()
  @IsString()
  @IsIn(INVEST_FREQUENCIES)
  frequency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  unit?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  sortOrder?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpsertIndicatorValueDto {
  @IsString()
  @Matches(DATE_YYYY_MM_DD, { message: 'obsDate must be YYYY-MM-DD' })
  obsDate!: string;

  @Type(() => Number)
  @IsNumber()
  value!: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  note?: string | null;
}

export class TriggerSyncDto {
  @IsOptional()
  @IsString()
  @Matches(DATE_YYYY_MM_DD, { message: 'fromDate must be YYYY-MM-DD' })
  fromDate?: string;

  @IsOptional()
  @IsString()
  @Matches(DATE_YYYY_MM_DD, { message: 'toDate must be YYYY-MM-DD' })
  toDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  days?: number;
}
