"""Hợp đồng dữ liệu của What-if Simulation Engine (khớp port ISimulationEngine phía server)."""
from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class ScenarioType(str, Enum):
    DEMAND_SURGE = "DEMAND_SURGE"
    HUB_PARKING_FULL = "HUB_PARKING_FULL"
    CHARGER_FAILURE = "CHARGER_FAILURE"
    CHARGING_SURGE = "CHARGING_SURGE"
    VEHICLE_CONCENTRATION = "VEHICLE_CONCENTRATION"
    WEATHER_CONGESTION = "WEATHER_CONGESTION"


LoadStatus = Literal["BALANCED", "OVERLOAD_RISK", "DEPLETED"]
Priority = Literal["LOW", "NORMAL", "HIGH", "URGENT"]
Effectiveness = Literal["LOW", "MEDIUM", "HIGH"]


class HubInput(BaseModel):
    """Một HubSnapshot trong NetworkSnapshot."""

    hubId: str
    hubName: str
    latitude: float
    longitude: float
    totalCapacity: int = Field(ge=0)
    totalChargers: int = Field(ge=0)
    availableVehicles: int = Field(ge=0)
    freeParkingSlots: int = Field(ge=0)
    freeChargingPoints: int = Field(ge=0)
    chargingVehicles: int = Field(ge=0, default=0)
    highBatteryChargingVehicles: int = Field(ge=0, default=0)


class ScenarioInput(BaseModel):
    """SimulationScenario (UC18)."""

    scenarioType: ScenarioType
    affectedHubIds: List[str] = Field(min_length=1)
    windowStart: datetime
    windowEnd: datetime
    demandIncreasePct: int = Field(ge=0, le=1000)
    vehicleReductionPct: int = Field(ge=0, le=100)
    failedChargerCount: int = Field(ge=0)


class SimulateRequest(BaseModel):
    hubs: List[HubInput] = Field(min_length=1)
    scenario: ScenarioInput
    # Độ lệch múi giờ của người vận hành (phút so với UTC), dùng để hiển thị giờ trong câu tóm tắt.
    utcOffsetMinutes: int = Field(default=420, ge=-720, le=840)


class HubPrediction(BaseModel):
    hubId: str
    availableVehicles: int
    freeParkingSlots: int
    freeChargingPoints: int
    predictedDemand: int
    loadStatus: LoadStatus
    loadRatio: float


class Recommendation(BaseModel):
    """CoordinationRecommendation (UC20)."""

    type: Literal["TRANSFER_VEHICLES", "ADJUST_CHARGING_SCHEDULE", "REDIRECT_USERS"]
    sourceHubId: Optional[str] = None
    targetHubId: Optional[str] = None
    vehicleCount: int = 0
    estimatedTimeMinutes: int = 0
    priority: Priority = "NORMAL"
    effectiveness: Effectiveness = "MEDIUM"
    description: str


class SimulateResponse(BaseModel):
    """SimulationResult (UC19) kèm dự báo từng Hub và phương án (UC20)."""

    affectedHubCount: int
    additionalDemandCount: int
    vehicleShortageCount: int
    congestionProbabilityPct: float
    headline: str
    hubs: List[HubPrediction]
    recommendations: List[Recommendation]
