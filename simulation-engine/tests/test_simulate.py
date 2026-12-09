"""Kiểm thử đơn vị cho What-if engine: chạy bằng `python -m pytest` trong thư mục simulation-engine."""
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

HUBS = [
    {"hubId": "H01", "hubName": "Metro ĐHQG", "latitude": 10.87, "longitude": 106.804, "totalCapacity": 60, "totalChargers": 6,
     "availableVehicles": 24, "freeParkingSlots": 26, "freeChargingPoints": 3, "chargingVehicles": 3, "highBatteryChargingVehicles": 2},
    {"hubId": "H02", "hubName": "Ký túc xá khu A", "latitude": 10.883, "longitude": 106.806, "totalCapacity": 50, "totalChargers": 6,
     "availableVehicles": 40, "freeParkingSlots": 8, "freeChargingPoints": 5, "chargingVehicles": 1, "highBatteryChargingVehicles": 0},
    {"hubId": "H10", "hubName": "Thư viện Trung tâm", "latitude": 10.876, "longitude": 106.803, "totalCapacity": 40, "totalChargers": 6,
     "availableVehicles": 20, "freeParkingSlots": 13, "freeChargingPoints": 3, "chargingVehicles": 3, "highBatteryChargingVehicles": 1},
]


def scenario(**kw):
    base = {"scenarioType": "DEMAND_SURGE", "affectedHubIds": ["H01"], "windowStart": "2026-11-20T17:00:00",
            "windowEnd": "2026-11-20T18:30:00", "demandIncreasePct": 200, "vehicleReductionPct": 50, "failedChargerCount": 0}
    base.update(kw)
    return base


def test_demand_surge_creates_shortage_and_transfer():
    res = client.post("/simulate", json={"hubs": HUBS, "scenario": scenario()})
    assert res.status_code == 200
    body = res.json()
    assert body["vehicleShortageCount"] > 0
    h01 = next(h for h in body["hubs"] if h["hubId"] == "H01")
    assert h01["loadStatus"] in ("OVERLOAD_RISK", "DEPLETED")
    transfer = [r for r in body["recommendations"] if r["type"] == "TRANSFER_VEHICLES"]
    assert transfer and transfer[0]["targetHubId"] == "H01"


def test_parking_full_hub_has_no_free_slots():
    res = client.post("/simulate", json={"hubs": HUBS, "scenario": scenario(scenarioType="HUB_PARKING_FULL", demandIncreasePct=0, vehicleReductionPct=0)})
    h01 = next(h for h in res.json()["hubs"] if h["hubId"] == "H01")
    assert h01["freeParkingSlots"] == 0 and h01["loadStatus"] == "DEPLETED"


def test_no_change_when_parameters_are_zero():
    res = client.post("/simulate", json={"hubs": HUBS, "scenario": scenario(demandIncreasePct=0, vehicleReductionPct=0)})
    assert res.json()["additionalDemandCount"] == 0


def test_rejects_unknown_hub():
    res = client.post("/simulate", json={"hubs": HUBS, "scenario": scenario(affectedHubIds=["H99"])})
    assert res.status_code == 422
