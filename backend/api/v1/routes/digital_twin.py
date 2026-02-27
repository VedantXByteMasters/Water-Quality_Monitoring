"""Digital twin simulation per plant"""
import uuid
from fastapi import APIRouter, Depends
from core.database import get_collection
from core.security import require_permission
from models.schemas import SimulationRequest, SimulationResult
from services.simulation_service import run_simulation

router = APIRouter()


@router.post("/simulate", response_model=SimulationResult)
async def simulate(
    body: SimulationRequest,
    user: dict = Depends(require_permission("write")),
):
    result = await run_simulation(body, user["tenant_id"])
    # Persist simulation result
    col = get_collection("simulations")
    await col.insert_one({"tenant_id": user["tenant_id"], **result.model_dump()})
    return result


@router.get("/simulations")
async def list_simulations(user: dict = Depends(require_permission("read"))):
    col = get_collection("simulations")
    cursor = col.find({"tenant_id": user["tenant_id"]}).sort("_id", -1).limit(20)
    results = []
    async for doc in cursor:
        doc["id"] = str(doc.pop("_id"))
        results.append(doc)
    return results


@router.get("/scenarios")
async def available_scenarios(user: dict = Depends(require_permission("read"))):
    return {
        "scenarios": [
            "heavy_rain", "industrial_spill", "equipment_failure",
            "drought", "algal_bloom", "chemical_leak", "power_outage",
        ]
    }
