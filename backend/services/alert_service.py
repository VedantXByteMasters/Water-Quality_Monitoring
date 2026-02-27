"""Alert threshold evaluation and creation service"""
import uuid
from datetime import datetime

from core.database import get_collection
from core.redis_client import publish
from models.schemas import SensorReading
import json
import logging

logger = logging.getLogger(__name__)

THRESHOLDS = {
    "ph":               {"min": 6.5, "max": 8.5},
    "turbidity":        {"max": 4.0},
    "dissolved_oxygen": {"min": 4.0},
    "ammonia":          {"max": 1.0},
    "temperature":      {"min": 5.0, "max": 35.0},
}


def _severity(deviation: float) -> str:
    if deviation > 0.5:
        return "critical"
    elif deviation > 0.25:
        return "high"
    elif deviation > 0.1:
        return "medium"
    return "low"


async def evaluate_thresholds(reading: SensorReading, tenant_id: str):
    col = get_collection("alerts")
    alerts_created = []

    checks = [
        ("ph", reading.ph),
        ("turbidity", reading.turbidity),
        ("dissolved_oxygen", reading.dissolved_oxygen),
        ("ammonia", reading.ammonia),
        ("temperature", reading.temperature),
    ]

    for param, value in checks:
        if value is None or param not in THRESHOLDS:
            continue
        t = THRESHOLDS[param]
        violated = False
        threshold_val = None

        if "min" in t and value < t["min"]:
            violated = True
            threshold_val = t["min"]
            deviation = abs(value - t["min"]) / max(abs(t["min"]), 0.001)
        elif "max" in t and value > t["max"]:
            violated = True
            threshold_val = t["max"]
            deviation = abs(value - t["max"]) / max(abs(t["max"]), 0.001)

        if violated:
            alert = {
                "alert_id": str(uuid.uuid4()),
                "tenant_id": tenant_id,
                "plant_id": reading.plant_id,
                "sensor_id": reading.sensor_id,
                "severity": _severity(deviation),
                "parameter": param,
                "value": value,
                "threshold": threshold_val,
                "message": f"{param} value {value} exceeds threshold {threshold_val}",
                "timestamp": datetime.utcnow().isoformat(),
                "resolved": False,
            }
            await col.insert_one(alert)
            await publish(
                f"alerts:{tenant_id}:{reading.plant_id}",
                json.dumps({"alert_id": alert["alert_id"], "severity": alert["severity"], "parameter": param}),
            )
            alerts_created.append(alert["alert_id"])
            logger.warning(f"Alert created: {param}={value} for plant {reading.plant_id}")

    return alerts_created
