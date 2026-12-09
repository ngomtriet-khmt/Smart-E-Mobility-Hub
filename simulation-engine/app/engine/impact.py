"""UC19 – Đánh giá ảnh hưởng (evaluateImpact).

Mô hình đơn giản, đủ để so sánh kịch bản trong bản MVP:
  - Nhu cầu cơ sở của một Hub trong khung giờ = 25% sức chứa × số giờ.
  - Lượng xe trả về trong khung giờ ≈ 80% nhu cầu cơ sở.
  - Tỷ lệ tải = nhu cầu / (xe khả dụng + xe trả về).
    > 1,5 → quá tải (DEPLETED), 1,0–1,5 → áp lực cao (OVERLOAD_RISK), < 1,0 → bình thường.
Mô phỏng chạy hoàn toàn trên bản sao, không gọi ngược về hệ thống thật (AD-7).
"""
from __future__ import annotations

from datetime import timedelta, timezone

from dataclasses import dataclass, field
from math import exp
from typing import Dict, List

from ..models import HubInput, ScenarioInput, ScenarioType
from .geo import distance_m

BASE_DEMAND_PER_CAPACITY_HOUR = 0.25
RETURN_RATIO = 0.8


@dataclass
class HubState:
    hub: HubInput
    base_demand: float
    demand: float
    available: float
    inflow: float
    free_slots: float
    free_chargers: float
    stuck_charging: float = 0.0
    shortage: float = 0.0
    ratio: float = 0.0
    status: str = "BALANCED"
    notes: List[str] = field(default_factory=list)


def _status(ratio: float, free_slots: float) -> str:
    if ratio > 1.5 or free_slots <= 0:
        return "DEPLETED"
    if ratio >= 1.0:
        return "OVERLOAD_RISK"
    return "BALANCED"


def _nearest(states: Dict[str, HubState], origin: HubInput, exclude: set, k: int = 2) -> List[HubState]:
    others = [s for hid, s in states.items() if hid not in exclude]
    others.sort(key=lambda s: distance_m(origin.latitude, origin.longitude, s.hub.latitude, s.hub.longitude))
    return others[:k]


def evaluate_impact(hubs: List[HubInput], scenario: ScenarioInput) -> Dict[str, HubState]:
    hours = max(0.25, (scenario.windowEnd - scenario.windowStart).total_seconds() / 3600)
    affected = set(scenario.affectedHubIds)
    pct = scenario.demandIncreasePct / 100
    reduction = scenario.vehicleReductionPct / 100

    states: Dict[str, HubState] = {}
    for h in hubs:
        base = h.totalCapacity * BASE_DEMAND_PER_CAPACITY_HOUR * hours
        states[h.hubId] = HubState(
            hub=h,
            base_demand=base,
            demand=base,
            available=float(h.availableVehicles),
            inflow=base * RETURN_RATIO,
            free_slots=float(h.freeParkingSlots),
            free_chargers=float(h.freeChargingPoints),
        )

    t = scenario.scenarioType
    for hid in affected:
        s = states.get(hid)
        if not s:
            continue
        if t == ScenarioType.DEMAND_SURGE:
            s.demand = s.base_demand * (1 + pct)
            s.available *= 1 - reduction
        elif t == ScenarioType.WEATHER_CONGESTION:
            s.demand = s.base_demand * (1 + pct)
            s.inflow *= 0.6  # xe về chậm do thời tiết
            s.available *= 1 - reduction
        elif t == ScenarioType.HUB_PARKING_FULL:
            s.free_slots = 0
            s.demand = s.base_demand * (1 + pct)
            s.available *= 1 - reduction
            # Xe trả về không vào được Hub đầy → dồn sang Hub lân cận
            for n in _nearest(states, s.hub, affected):
                n.free_slots = max(0.0, n.free_slots - s.inflow / 2)
                n.inflow += s.inflow / 2
            s.inflow = 0
        elif t == ScenarioType.CHARGER_FAILURE:
            failed = min(scenario.failedChargerCount, s.hub.totalChargers)
            s.free_chargers = max(0.0, s.free_chargers - failed)
            s.stuck_charging = min(float(s.hub.chargingVehicles), failed)
            s.available = max(0.0, s.available * (1 - reduction) - s.stuck_charging * 0.5)
            s.demand = s.base_demand * (1 + pct)
        elif t == ScenarioType.CHARGING_SURGE:
            charging_demand = (s.hub.chargingVehicles + 2) * (1 + pct)
            overflow = max(0.0, charging_demand - s.hub.totalChargers)
            s.free_chargers = 0 if overflow > 0 else max(0.0, s.hub.totalChargers - charging_demand)
            s.stuck_charging = overflow
            s.available = max(0.0, s.available * (1 - reduction) - overflow * 0.7)
            s.demand = s.base_demand
        elif t == ScenarioType.VEHICLE_CONCENTRATION:
            extra = s.hub.totalCapacity * pct
            s.available += min(extra, s.free_slots)
            s.free_slots = max(0.0, s.free_slots - extra)
            # Các Hub khác mất số xe tương ứng
            others = [o for oid, o in states.items() if oid not in affected]
            for o in others:
                o.available = max(0.0, o.available - extra / max(1, len(others)))

    # Hub không bị ảnh hưởng trực tiếp vẫn chịu áp lực khi nhận khách tràn sang
    if t in (ScenarioType.DEMAND_SURGE, ScenarioType.WEATHER_CONGESTION):
        for hid in affected:
            s = states.get(hid)
            if not s:
                continue
            spill = max(0.0, s.demand - (s.available + s.inflow)) * 0.3
            for n in _nearest(states, s.hub, affected):
                n.demand += spill / 2

    if t == ScenarioType.WEATHER_CONGESTION:
        for s in states.values():
            if s.hub.hubId not in affected:
                s.demand *= 1 + pct / 3

    for s in states.values():
        supply = s.available + s.inflow
        s.ratio = s.demand / max(1.0, supply)
        s.shortage = max(0.0, s.demand - supply)
        s.status = _status(s.ratio, s.free_slots if s.hub.totalCapacity else 1)
    return states


def summarize(states: Dict[str, HubState], scenario: ScenarioInput, utc_offset_minutes: int = 420) -> dict:
    affected_count = sum(1 for s in states.values() if s.status != "BALANCED")
    additional = sum(max(0.0, s.demand - s.base_demand) for s in states.values())
    shortage = sum(s.shortage for s in states.values())
    max_ratio = max((s.ratio for s in states.values()), default=0.0)
    full_hubs = sum(1 for s in states.values() if s.free_slots <= 0)
    congestion = 100 * (1 - exp(-max(0.0, max_ratio - 0.6) * 1.4))
    congestion = min(99.0, congestion + 8 * full_hubs)

    worst = max(states.values(), key=lambda s: (s.shortage, s.ratio))
    level = "Cao" if congestion >= 60 else "Trung bình" if congestion >= 30 else "Thấp"
    start = scenario.windowStart.astimezone(timezone(timedelta(minutes=utc_offset_minutes))).strftime("%H:%M")
    if worst.shortage >= 1:
        headline = f"Tắc nghẽn mức độ {level}: {worst.hub.hubName} dự kiến thiếu {round(worst.shortage)} xe vào {start}."
    elif full_hubs:
        headline = f"Tắc nghẽn mức độ {level}: {full_hubs} Hub hết chỗ đỗ trong khung giờ mô phỏng."
    else:
        headline = f"Mạng lưới đáp ứng được kịch bản, mức tắc nghẽn {level}."
    return {
        "affectedHubCount": affected_count,
        "additionalDemandCount": round(additional),
        "vehicleShortageCount": round(shortage),
        "congestionProbabilityPct": round(congestion, 1),
        "headline": headline,
    }
