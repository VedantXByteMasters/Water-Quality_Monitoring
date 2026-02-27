"""Digital twin simulation engine per plant."""
import uuid
from datetime import datetime, timedelta
from typing import Any, Dict, List

from models.schemas import SimulationRequest, SimulationResult

SCENARIO_IMPACTS = {
    "heavy_rain":         {"turbidity": 3.5, "ph": -0.5, "do": -1.0},
    "industrial_spill":   {"turbidity": 8.0, "ph": -2.0, "ammonia": 5.0, "heavy_metals": 1.0},
    "equipment_failure":  {"turbidity": 2.0, "do": -2.0},
    "drought":            {"turbidity": 2.0, "conductivity": 200, "temperature": 4.0},
    "algal_bloom":        {"do": -3.0, "ph": 1.5, "turbidity": 3.0},
    "chemical_leak":      {"ph": -3.0, "conductivity": 500, "ammonia": 8.0},
    "power_outage":       {"do": -1.5, "temperature": 2.0},
}

PARAMETER_LIMITS = {
    "ph":       (6.5, 8.5),
    "turbidity":(0, 4.0),
    "do":       (4.0, 12.0),
    "ammonia":  (0, 1.0),
}

MITIGATION_MAP = {
    "turbidity":    "Increase filtration rate by 40%; deploy coagulant dosing",
    "ph":           "Activate pH correction dosing system; check chemical feed",
    "do":           "Increase aeration; check dissolved oxygen probes",
    "ammonia":      "Activate nitrification stage; increase biological treatment",
    "heavy_metals": "Activate precipitation treatment; alert regulatory authority",
    "conductivity": "Activate dilution flow; check industrial discharge permits",
}


async def run_simulation(request: SimulationRequest, tenant_id: str) -> SimulationResult:
    impacts = SCENARIO_IMPACTS.get(request.scenario, {})
    violations = []
    actions = []
    timeline = []

    base_values = {
        "ph": 7.2, "turbidity": 1.5, "do": 6.5,
        "ammonia": 0.3, "conductivity": 350.0, "temperature": 18.0,
    }
    base_values.update(request.parameters)

    for hour in range(0, min(request.duration_hours, 24), 6):
        factor = min(1.0, hour / 12)  # Impact ramps up over 12h
        state = {}
        for param, base in base_values.items():
            delta = impacts.get(param, 0) * factor
            state[param] = round(base + delta, 2)
        timeline.append({"hour": hour, "state": state})

    # Check violations at peak impact (factor=1)
    for param, (lo, hi) in PARAMETER_LIMITS.items():
        peak_val = base_values[param] + impacts.get(param, 0)
        if peak_val < lo or peak_val > hi:
            violations.append(f"{param} violation: predicted {round(peak_val, 2)} (limit {lo}-{hi})")
            if param in MITIGATION_MAP:
                actions.append(MITIGATION_MAP[param])

    risk_level = "critical" if len(violations) >= 3 else "high" if len(violations) >= 1 else "low"

    return SimulationResult(
        simulation_id=str(uuid.uuid4()),
        plant_id=request.plant_id,
        scenario=request.scenario,
        risk_level=risk_level,
        predicted_violations=violations,
        recommended_actions=list(set(actions)),
        timeline=timeline,
    )
