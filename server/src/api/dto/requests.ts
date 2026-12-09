/** DTO đầu vào của API, được kiểm tra bằng class-validator trước khi tới controller nghiệp vụ. */
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsLatitude,
  IsLongitude,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { IncidentFaultType, Language, PriorityLevel, ResourceType, ScenarioType, ThemeMode, UserRole, VehicleType } from '../../domain/enums';

export class LoginDto {
  @IsString() @MinLength(1) username: string;
  @IsString() @MinLength(1) password: string;
  @IsEnum(UserRole) portal: UserRole;
}

export class PreferencesDto {
  @IsOptional() @IsEnum(ThemeMode) themeMode?: ThemeMode;
  @IsOptional() @IsEnum(Language) language?: Language;
}

export class GeoPointDto {
  @IsLatitude() latitude: number;
  @IsLongitude() longitude: number;
}

export class SearchHubsDto {
  @IsEnum(ResourceType) resourceType: ResourceType;
  @IsOptional() @IsEnum(VehicleType) vehicleType?: VehicleType;
  @ValidateNested() @Type(() => GeoPointDto) origin: GeoPointDto;
  @IsOptional() @ValidateNested() @Type(() => GeoPointDto) destination?: GeoPointDto;
  @IsOptional() @IsNumber() @Min(100) @Max(10000) radiusMeters?: number;
}

export class VehicleReservationDto {
  @IsString() hubId: string;
  @IsString() vehicleId: string;
}

export class ParkingReservationDto {
  @IsString() hubId: string;
  @IsOptional() @IsString() privateVehicleId?: string;
  @IsDateString() arrivalTime: string;
}

export class ChargingRequestDto {
  @IsString() hubId: string;
  @IsString() privateVehicleId: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string;
  @IsDateString() slotStart: string;
  @IsDateString() slotEnd: string;
}

/** UC06 bước 5: kiểm tra khung giờ trước khi xác nhận (chưa bắt buộc mã xe). */
export class ChargingValidateDto {
  @IsString() hubId: string;
  @IsOptional() @IsString() privateVehicleId?: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date: string;
  @IsDateString() slotStart: string;
  @IsDateString() slotEnd: string;
}

export class ScanDto {
  @IsString() @MinLength(2) code: string;
  @IsOptional() @ValidateNested() @Type(() => GeoPointDto) location?: GeoPointDto;
}

export class ResolveConflictDto {
  @IsString() reservationId: string;
  @IsBoolean() cancelOld: boolean;
}

export class ConfirmPickupDto {
  @IsString() vehicleId: string;
}

export class ConfirmReturnDto {
  @IsString() returnHubId: string;
  @IsBoolean() isDamaged: boolean;
  @IsOptional() @IsString() damageDescription?: string;
}

export class CreateIncidentDto {
  @IsString() hubId: string;
  @IsString() resourceId: string;
  @IsEnum(ResourceType) resourceType: ResourceType;
  @IsEnum(IncidentFaultType) faultType: IncidentFaultType;
  @IsString() description: string;
}

export class HandleIncidentDto {
  @IsEnum(IncidentFaultType) faultType: IncidentFaultType;
  @IsEnum(PriorityLevel) priority: PriorityLevel;
  @IsOptional() @IsString() staffId?: string;
  @IsOptional() @IsString() plan?: string;
}

export class ManualProposalDto {
  @IsString() sourceHubId: string;
  @IsString() targetHubId: string;
  @IsOptional() @IsArray() @IsString({ each: true }) selectedVehicleIds?: string[];
}

export class ConfirmTransferDto {
  @IsString() sourceHubId: string;
  @IsString() targetHubId: string;
  @IsArray() @ArrayMaxSize(60) @IsString({ each: true }) vehicleIds: string[];
  @IsEnum(PriorityLevel) priority: PriorityLevel;
  @IsString() staffId: string;
  @IsOptional() @IsString() relatedAlertId?: string;
}

export class TransferReportDto {
  @IsBoolean() success: boolean;
  @IsOptional() @IsArray() @IsString({ each: true }) damagedVehicleIds?: string[];
}

export class ScheduleAdjustmentDto {
  @IsString() taskId: string;
  @IsDateString() start: string;
  @IsDateString() end: string;
  @IsString() pointId: string;
  @IsEnum(PriorityLevel) priority: PriorityLevel;
}

export class AdjustScheduleDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => ScheduleAdjustmentDto) adjustments: ScheduleAdjustmentDto[];
}

export class ScenarioDto {
  @IsEnum(ScenarioType) scenarioType: ScenarioType;
  @IsArray() @IsString({ each: true }) affectedHubIds: string[];
  @IsDateString() windowStart: string;
  @IsDateString() windowEnd: string;
  @IsInt() demandIncreasePct: number;
  @IsInt() vehicleReductionPct: number;
  @IsInt() failedChargerCount: number;
}

export class ApplyRecommendationsDto {
  @IsArray() @IsString({ each: true }) recommendationIds: string[];
}

// ---------------- công cụ demo (bộ giả lập IoT) ----------------
export class DeviceFaultDto {
  @IsString() deviceId: string;
  @IsOptional() @IsInt() @Min(0) @Max(5) failNext?: number;
}

export class VehicleLocationDto {
  @IsString() vehicleId: string;
  @IsOptional() @IsString() hubId?: string;
  @IsOptional() @IsIn(['OUTSIDE', 'HUB', 'CLEAR']) mode?: 'OUTSIDE' | 'HUB' | 'CLEAR';
}

export class ToggleDto {
  @IsBoolean() enabled: boolean;
}
