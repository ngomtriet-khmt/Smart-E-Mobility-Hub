"""UC20 – Đề xuất phương án điều phối (buildRecommendations)."""
from __future__ import annotations

from typing import Dict, List

from ..models import Recommendation, ScenarioInput, ScenarioType
from .geo import distance_m
from .impact import HubState

WALK_SPEED_M_PER_MIN = 250  # tốc độ kỹ thuật viên chở xe giữa các Hub
SAFE_RESERVE_RATIO = 0.3  # Hub nguồn phải giữ lại ít nhất 30% sức chứa


def _dist(a: HubState, b: HubState) -> float:
    return distance_m(a.hub.latitude, a.hub.longitude, b.hub.latitude, b.hub.longitude)


def _surplus(s: HubState) -> int:
    return int(s.available + s.inflow - s.demand - s.hub.totalCapacity * SAFE_RESERVE_RATIO * 0.5)


def build_recommendations(states: Dict[str, HubState], scenario: ScenarioInput) -> List[Recommendation]:
    recs: List[Recommendation] = []
    slow = 2 if scenario.scenarioType == ScenarioType.WEATHER_CONGESTION else 1
    pressured = sorted((s for s in states.values() if s.status != "BALANCED"), key=lambda s: (s.shortage, s.ratio), reverse=True)
    used_sources: set = set()

    # 1. Điều chuyển xe từ Hub dư gần nhất tới Hub thiếu
    for target in pressured[:2]:
        need = round(target.shortage)
        if scenario.scenarioType == ScenarioType.HUB_PARKING_FULL and target.free_slots <= 0:
            # Hub hết chỗ: chuyển bớt xe ra Hub còn nhiều chỗ trống
            dest = max(
                (s for s in states.values() if s is not target and s.status == "BALANCED"),
                key=lambda s: (s.free_slots, -_dist(target, s)),
                default=None,
            )
            if dest:
                count = max(3, min(int(dest.free_slots), round(target.hub.totalCapacity * 0.1)))
                recs.append(
                    Recommendation(
                        type="TRANSFER_VEHICLES",
                        sourceHubId=target.hub.hubId,
                        targetHubId=dest.hub.hubId,
                        vehicleCount=count,
                        estimatedTimeMinutes=int(10 + _dist(target, dest) / WALK_SPEED_M_PER_MIN) * slow,
                        priority="URGENT",
                        effectiveness="HIGH",
                        description=f"Chuyển {count} xe từ {target.hub.hubName} (hết chỗ) sang {dest.hub.hubName} còn {int(dest.free_slots)} chỗ trống.",
                    )
                )
            continue
        if need < 1:
            continue
        candidates = sorted(
            (s for s in states.values() if s is not target and s.hub.hubId not in used_sources and _surplus(s) >= 3),
            key=lambda s: _dist(target, s),
        )
        if not candidates:
            continue
        source = candidates[0]
        count = min(need, _surplus(source))
        used_sources.add(source.hub.hubId)
        recs.append(
            Recommendation(
                type="TRANSFER_VEHICLES",
                sourceHubId=source.hub.hubId,
                targetHubId=target.hub.hubId,
                vehicleCount=count,
                estimatedTimeMinutes=int(10 + _dist(target, source) / WALK_SPEED_M_PER_MIN) * slow,
                priority="URGENT" if need >= 10 else "HIGH",
                effectiveness="HIGH",
                description=f"Từ {source.hub.hubName} (đang dư) sang {target.hub.hubName}.",
            )
        )

    # 2. Tạm dừng sạc các xe đã đủ pin để tăng xe Sẵn sàng
    for target in pressured[:2]:
        pausable = min(target.hub.highBatteryChargingVehicles, max(1, round(target.shortage)) if target.shortage else target.hub.highBatteryChargingVehicles)
        if scenario.scenarioType in (ScenarioType.CHARGER_FAILURE, ScenarioType.CHARGING_SURGE):
            pausable = max(pausable, min(target.hub.chargingVehicles, round(target.stuck_charging)))
        if pausable >= 1:
            recs.append(
                Recommendation(
                    type="ADJUST_CHARGING_SCHEDULE",
                    sourceHubId=target.hub.hubId,
                    targetHubId=target.hub.hubId,
                    vehicleCount=int(pausable),
                    estimatedTimeMinutes=5,
                    priority="HIGH",
                    effectiveness="MEDIUM",
                    description=f"Ngừng sạc {int(pausable)} xe có mức pin >60% tại {target.hub.hubName} để chuyển sang trạng thái Sẵn sàng.",
                )
            )
            break

    # 3. Khuyến nghị sinh viên sang Hub thay thế gần nhất đang bình thường
    if pressured:
        origin = pressured[0]
        alternatives = sorted(
            (s for s in states.values() if s.status == "BALANCED" and s.available >= 5),
            key=lambda s: _dist(origin, s),
        )
        if alternatives:
            alt = alternatives[0]
            meters = round(_dist(origin, alt) / 50) * 50
            recs.append(
                Recommendation(
                    type="REDIRECT_USERS",
                    sourceHubId=origin.hub.hubId,
                    targetHubId=alt.hub.hubId,
                    vehicleCount=0,
                    estimatedTimeMinutes=1,
                    priority="NORMAL",
                    effectiveness="MEDIUM",
                    description=f"Gửi thông báo trên app Sinh viên, điều hướng khách từ {origin.hub.hubName} sang {alt.hub.hubName} cách đó {meters} m.",
                )
            )
    return recs
