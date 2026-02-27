"""Alert management endpoints"""
from typing import List, Optional
from bson import ObjectId
from fastapi import APIRouter, Depends, Query

from core.database import get_collection
from core.security import require_permission
from models.schemas import Alert

router = APIRouter()


@router.get("/", response_model=List[dict])
async def list_alerts(
    plant_id: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    resolved: Optional[bool] = Query(None),
    limit: int = Query(default=50, le=500),
    user: dict = Depends(require_permission("read")),
):
    col = get_collection("alerts")
    query = {"tenant_id": user["tenant_id"]}
    if plant_id:
        query["plant_id"] = plant_id
    if severity:
        query["severity"] = severity
    if resolved is not None:
        query["resolved"] = resolved

    cursor = col.find(query).sort("timestamp", -1).limit(limit)
    results = []
    async for doc in cursor:
        doc["id"] = str(doc.pop("_id"))
        results.append(doc)
    return results


@router.patch("/{alert_id}/resolve")
async def resolve_alert(alert_id: str, user: dict = Depends(require_permission("write"))):
    col = get_collection("alerts")
    result = await col.update_one(
        {"_id": ObjectId(alert_id), "tenant_id": user["tenant_id"]},
        {"$set": {"resolved": True}},
    )
    if result.matched_count == 0:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Alert not found")
    return {"status": "resolved"}


@router.get("/stats")
async def alert_stats(user: dict = Depends(require_permission("read"))):
    col = get_collection("alerts")
    pipeline = [
        {"$match": {"tenant_id": user["tenant_id"]}},
        {"$group": {"_id": "$severity", "count": {"$sum": 1}}},
    ]
    result = {doc["_id"]: doc["count"] async for doc in col.aggregate(pipeline)}
    return {"by_severity": result}
