"""What-if Simulation Engine (Python 3.11 + FastAPI) – Sub 3, AD-7 và AD-9.

Nhận NetworkSnapshot và SimulationScenario từ SimulationController, trả SimulationResult
gồm dự báo từng Hub và danh sách phương án điều phối. Engine không truy cập hệ thống thật.
"""
from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from .engine.impact import evaluate_impact, summarize
from .engine.recommendations import build_recommendations
from .models import HubPrediction, SimulateRequest, SimulateResponse

app = FastAPI(title="Smart E-Mobility Hub – What-if Simulation Engine", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/simulate", response_model=SimulateResponse)
def simulate(req: SimulateRequest) -> SimulateResponse:
    if req.scenario.windowEnd <= req.scenario.windowStart:
        raise HTTPException(status_code=422, detail="windowEnd phải sau windowStart")
    known = {h.hubId for h in req.hubs}
    unknown = [h for h in req.scenario.affectedHubIds if h not in known]
    if unknown:
        raise HTTPException(status_code=422, detail=f"Hub không có trong snapshot: {', '.join(unknown)}")

    states = evaluate_impact(req.hubs, req.scenario)
    summary = summarize(states, req.scenario, req.utcOffsetMinutes)
    hubs = [
        HubPrediction(
            hubId=s.hub.hubId,
            availableVehicles=max(0, round(s.available + s.inflow - s.demand)),
            freeParkingSlots=max(0, round(s.free_slots)),
            freeChargingPoints=max(0, round(s.free_chargers)),
            predictedDemand=round(s.demand),
            loadStatus=s.status,  # type: ignore[arg-type]
            loadRatio=round(s.ratio, 2),
        )
        for s in states.values()
    ]
    return SimulateResponse(**summary, hubs=hubs, recommendations=build_recommendations(states, req.scenario))
