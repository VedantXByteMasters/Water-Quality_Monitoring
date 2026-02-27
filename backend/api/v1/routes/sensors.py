"""Sensor data ingestion, retrieval, and WebSocket live feed"""
import json
from datetime import datetime
from typing import List, Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, WebSocket, WebSocketDisconnect

from core.database import get_collection
from core.redis_client import get_redis, publish
from core.security import get_current_user, require_permission
from models.schemas import SensorReading, SensorReadingOut
from services.ai_service import classify_reading, detect_anomaly
from services.alert_service import evaluate_thresholds

router = APIRouter()


def _serialize(doc) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


@router.post("/readings", status_code=201)
async def ingest_reading(
    body: SensorReading,
    user: dict = Depends(require_permission("write")),
):
    col = get_collection("sensor_readings")

    # AI classification + anomaly detection
    classification = await classify_reading(body)
    anomaly_score = await detect_anomaly(body)

    doc = body.model_dump()
    doc["tenant_id"] = user["tenant_id"]
    doc["classification"] = classification
    doc["anomaly_score"] = anomaly_score
    doc["timestamp"] = doc["timestamp"].isoformat()

    result = await col.insert_one(doc)

    # Publish live update to Redis pub/sub
    await publish(
        f"live:{user['tenant_id']}:{body.plant_id}",
        json.dumps({"sensor_id": body.sensor_id, "classification": classification, "anomaly_score": anomaly_score}),
    )

    # Check alert thresholds
    await evaluate_thresholds(body, user["tenant_id"])

    return {"id": str(result.inserted_id), "classification": classification, "anomaly_score": anomaly_score}


@router.get("/readings", response_model=List[dict])
async def get_readings(
    plant_id: Optional[str] = Query(None),
    limit: int = Query(default=100, le=1000),
    skip: int = Query(default=0),
    user: dict = Depends(require_permission("read")),
):
    col = get_collection("sensor_readings")
    query = {"tenant_id": user["tenant_id"]}
    if plant_id:
        query["plant_id"] = plant_id

    cursor = col.find(query).sort("timestamp", -1).skip(skip).limit(limit)
    return [_serialize(doc) async for doc in cursor]


@router.get("/readings/{reading_id}")
async def get_reading(reading_id: str, user: dict = Depends(require_permission("read"))):
    col = get_collection("sensor_readings")
    doc = await col.find_one({"_id": ObjectId(reading_id), "tenant_id": user["tenant_id"]})
    if not doc:
        raise HTTPException(status_code=404, detail="Reading not found")
    return _serialize(doc)


@router.websocket("/live/{plant_id}")
async def websocket_live(websocket: WebSocket, plant_id: str):
    """WebSocket endpoint - streams live sensor events from Redis pub/sub."""
    await websocket.accept()
    r = get_redis()
    # Quick auth via token query param
    token = websocket.query_params.get("token", "")
    if not token:
        await websocket.close(code=4001)
        return

    pubsub = r.pubsub()
    try:
        # Subscribe to all tenants for demo; production: parse token for tenant_id
        await pubsub.psubscribe(f"live:*:{plant_id}")
        async for message in pubsub.listen():
            if message["type"] == "pmessage":
                await websocket.send_text(message["data"])
    except WebSocketDisconnect:
        pass
    finally:
        await pubsub.punsubscribe()
        await pubsub.close()
