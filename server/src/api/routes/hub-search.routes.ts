import { Body, Controller, Get, HttpCode, Param, ParseFloatPipe, Post, Query } from '@nestjs/common';
import { NotFoundError } from '../../common/exception/domain.error';
import { HubSearchController } from '../../controller/hub-search.controller';
import { ResourceType, UserRole, VehicleType } from '../../domain/enums';
import { GeoPoint, SearchCriteria } from '../../domain/valueobjects';
import { SearchHubsDto } from '../dto/requests';
import { hubDetailView, hubView, recommendationView, vehicleView } from '../dto/views';
import { Roles } from '../security/decorators';

/** Router của HubSearchController – UC01, UC02 (đọc dữ liệu Hub dùng chung cho cả hai cổng). */
@Controller()
export class HubSearchRoutes {
  constructor(private readonly search: HubSearchController) {}

  @Get('hubs')
  listHubs(@Query('lat') lat?: string, @Query('lng') lng?: string) {
    if (lat && lng) return this.search.listHubsAround(new GeoPoint(Number(lat), Number(lng))).map(recommendationView);
    return this.search.listHubsAround(new GeoPoint(10.876, 106.802)).map((r) => recommendationView(r)).sort((a, b) => a.hub.hubId.localeCompare(b.hub.hubId));
  }

  @Get('hubs/:hubId')
  hubDetails(@Param('hubId') hubId: string) {
    const hub = this.search.getHubDetails(hubId);
    if (!hub) throw new NotFoundError('Hub', hubId);
    return hubDetailView(hub);
  }

  @Get('hubs/:hubId/bookable-vehicles')
  bookable(@Param('hubId') hubId: string, @Query('type') type?: VehicleType) {
    const hub = this.search.getHubDetails(hubId);
    if (!hub) throw new NotFoundError('Hub', hubId);
    return {
      hub: hubView(hub),
      isStale: this.search.isHubDataStale(hub),
      vehicles: this.search.getBookableVehicles(hub).filter((v) => !type || v.getVehicleType() === type).map(vehicleView),
    };
  }

  @Get('hubs/:hubId/alternatives')
  alternatives(@Param('hubId') hubId: string, @Query('type') type: ResourceType = ResourceType.SHARED_VEHICLE) {
    return this.search.suggestAlternatives(hubId, type).map(recommendationView);
  }

  @Get('vehicles/:vehicleId')
  vehicle(@Param('vehicleId') vehicleId: string) {
    const v = this.search.getVehicleDetails(vehicleId);
    if (!v) throw new NotFoundError('xe', vehicleId);
    return vehicleView(v);
  }

  @Roles(UserRole.STUDENT)
  @Get('search/criteria')
  criteria(@Query('type') type?: ResourceType) {
    return this.search.startSearch(type ?? null);
  }

  @Roles(UserRole.STUDENT)
  @Post('search/hubs')
  @HttpCode(200)
  searchHubs(@Body() dto: SearchHubsDto) {
    const criteria = new SearchCriteria(
      dto.resourceType,
      dto.vehicleType ?? null,
      new GeoPoint(dto.origin.latitude, dto.origin.longitude),
      dto.destination ? new GeoPoint(dto.destination.latitude, dto.destination.longitude) : null,
      dto.radiusMeters ?? this.search.startSearch(dto.resourceType).radiusMeters,
    );
    const result = this.search.searchHubs(criteria);
    return { outcome: result.outcome, radiusMeters: criteria.getRadiusMeters(), hubs: result.hubs.map(recommendationView) };
  }

  /** Tiện ích cho bản đồ: khoảng cách từ một điểm tới mọi Hub. */
  @Get('hubs-distance')
  distance(@Query('lat', ParseFloatPipe) lat: number, @Query('lng', ParseFloatPipe) lng: number) {
    return this.search.listHubsAround(new GeoPoint(lat, lng)).map((r) => ({ hubId: r.getHub().getHubId(), distanceMeters: r.getDistanceMeters() }));
  }
}
