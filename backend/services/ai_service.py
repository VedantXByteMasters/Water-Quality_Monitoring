"""AI inference service - wastewater classification and anomaly detection.

Production: delegates to dedicated AI microservice (GPU node).
This module also includes a local lightweight fallback using rule-based logic
so the platform runs without a GPU node during development.
"""
import logging
from typing import Optional

import httpx

from core.config import settings
from models.schemas import SensorReading

logger = logging.getLogger(__name__)

POLLUTION_THRESHOLDS = {
    "critical": {"ph_min": 5.0, "ph_max": 9.5, "turbidity": 10.0, "ammonia": 5.0, "do_min": 1.0},
    "high":     {"ph_min": 5.5, "ph_max": 9.0, "turbidity": 6.0,  "ammonia": 2.0, "do_min": 2.0},
    "moderate": {"ph_min": 6.0, "ph_max": 8.5, "turbidity": 4.0,  "ammonia": 1.0, "do_min": 4.0},
}


def _rule_based_classify(reading: SensorReading) -> str:
    """Lightweight rule-based fallback classifier."""
    score = 0
    if reading.ph is not None:
        if reading.ph < 5.0 or reading.ph > 9.5:
            score += 3
        elif reading.ph < 5.5 or reading.ph > 9.0:
            score += 2
        elif reading.ph < 6.5 or reading.ph > 8.5:
            score += 1
    if reading.turbidity is not None:
        if reading.turbidity > 10:
            score += 3
        elif reading.turbidity > 6:
            score += 2
        elif reading.turbidity > 4:
            score += 1
    if reading.dissolved_oxygen is not None:
        if reading.dissolved_oxygen < 1:
            score += 3
        elif reading.dissolved_oxygen < 2:
            score += 2
        elif reading.dissolved_oxygen < 4:
            score += 1
    if reading.ammonia is not None and reading.ammonia > 2:
        score += 2

    if score >= 6:
        return "critically_polluted"
    elif score >= 4:
        return "heavily_polluted"
    elif score >= 2:
        return "moderately_polluted"
    elif score >= 1:
        return "slightly_polluted"
    return "clean"


def _rule_based_anomaly(reading: SensorReading) -> float:
    """Returns anomaly score 0.0-1.0."""
    flags = 0
    total = 0
    params = [reading.ph, reading.turbidity, reading.dissolved_oxygen, reading.ammonia, reading.conductivity]
    for p in params:
        if p is not None:
            total += 1
    if reading.ph is not None:
        if reading.ph < 4.0 or reading.ph > 10.5:
            flags += 1
    if reading.turbidity is not None and reading.turbidity > 20:
        flags += 1
    if reading.dissolved_oxygen is not None and reading.dissolved_oxygen < 0.5:
        flags += 1
    if reading.ammonia is not None and reading.ammonia > 10:
        flags += 1
    return round(flags / max(total, 1), 2)


async def classify_reading(reading: SensorReading) -> str:
    """Call AI service for image/sensor classification, fall back to rules."""
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            resp = await client.post(
                f"{settings.AI_SERVICE_URL}/classify",
                json=reading.model_dump(mode="json"),
            )
            if resp.status_code == 200:
                return resp.json().get("classification", "unknown")
    except Exception as e:
        logger.debug(f"AI service unavailable, using rule-based classifier: {e}")
    return _rule_based_classify(reading)


async def detect_anomaly(reading: SensorReading) -> float:
    """Call AI service for anomaly score, fall back to rules."""
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            resp = await client.post(
                f"{settings.AI_SERVICE_URL}/anomaly",
                json=reading.model_dump(mode="json"),
            )
            if resp.status_code == 200:
                return resp.json().get("score", 0.0)
    except Exception:
        pass
    return _rule_based_anomaly(reading)
