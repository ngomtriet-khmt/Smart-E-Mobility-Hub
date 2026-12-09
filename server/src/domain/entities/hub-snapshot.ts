import { HubLoadStatus } from '../enums';
import { SystemConfig } from '../valueobjects';
import type { Hub } from './hub';

/** Bản ghi trạng thái giả định của một Hub – thành phần của NetworkSnapshot. */
export class HubSnapshot {
  private readonly hubId: string;
  private readonly hubName: string;
  private readonly latitude: number;
  private readonly longitude: number;
  private readonly totalCapacity: number;
  private readonly totalChargers: number;
  private availableVehicles: number;
  private freeParkingSlots: number;
  private freeChargingPoints: number;
  private predictedDemand = 0;
  private predictedLoadStatus: HubLoadStatus;

  constructor(hub: Hub | HubSnapshot) {
    if (hub instanceof HubSnapshot) {
      this.hubId = hub.hubId;
      this.hubName = hub.hubName;
      this.latitude = hub.latitude;
      this.longitude = hub.longitude;
      this.totalCapacity = hub.totalCapacity;
      this.totalChargers = hub.totalChargers;
      this.availableVehicles = hub.availableVehicles;
      this.freeParkingSlots = hub.freeParkingSlots;
      this.freeChargingPoints = hub.freeChargingPoints;
      this.predictedDemand = hub.predictedDemand;
      this.predictedLoadStatus = hub.predictedLoadStatus;
      return;
    }
    this.hubId = hub.getHubId();
    this.hubName = hub.getName();
    this.latitude = hub.getCoordinates().getLatitude();
    this.longitude = hub.getCoordinates().getLongitude();
    this.totalCapacity = hub.getTotalParkingCapacity();
    this.totalChargers = hub.getChargingPoints().length;
    this.availableVehicles = hub.getAvailableVehicleCount(SystemConfig.MIN_RENTAL_BATTERY_PCT);
    this.freeParkingSlots = hub.getFreeParkingSlotCount();
    this.freeChargingPoints = hub.getFreeChargingPointCount();
    this.predictedLoadStatus = hub.getLoadStatus();
  }

  getHubId(): string {
    return this.hubId;
  }

  getHubName(): string {
    return this.hubName;
  }

  getLatitude(): number {
    return this.latitude;
  }

  getLongitude(): number {
    return this.longitude;
  }

  getTotalCapacity(): number {
    return this.totalCapacity;
  }

  getTotalChargers(): number {
    return this.totalChargers;
  }

  getAvailableVehicles(): number {
    return this.availableVehicles;
  }

  getFreeParkingSlots(): number {
    return this.freeParkingSlots;
  }

  getFreeChargingPoints(): number {
    return this.freeChargingPoints;
  }

  getPredictedDemand(): number {
    return this.predictedDemand;
  }

  getPredictedLoadStatus(): HubLoadStatus {
    return this.predictedLoadStatus;
  }

  applyDelta(vehicleDelta: number, parkingDelta: number, chargerDelta: number): void {
    this.availableVehicles = Math.max(0, this.availableVehicles + vehicleDelta);
    this.freeParkingSlots = Math.min(this.totalCapacity, Math.max(0, this.freeParkingSlots + parkingDelta));
    this.freeChargingPoints = Math.min(this.totalChargers, Math.max(0, this.freeChargingPoints + chargerDelta));
  }

  setPrediction(demand: number, status: HubLoadStatus): void {
    this.predictedDemand = demand;
    this.predictedLoadStatus = status;
  }

  getPredictedOccupancyRate(): number {
    return this.totalCapacity === 0 ? 0 : (this.totalCapacity - this.freeParkingSlots) / this.totalCapacity;
  }
}
