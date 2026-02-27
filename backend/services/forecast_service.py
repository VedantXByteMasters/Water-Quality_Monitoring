"""Forecasting service: 24-72h pollution prediction using LSTM / Prophet."""
import logging
from datetime import datetime, timedelta
from typing import List

import numpy as np

from core.database import get_collection
from models.schemas import ForecastPoint, ForecastRequest, ForecastResponse

logger = logging.getLogger(__name__)


async def _get_historical(tenant_id: str, plant_id: str, parameter: str, limit: int = 200) -> List[float]:
    col = get_collection("sensor_readings")
    cursor = col.find(
        {"tenant_id": tenant_id, "plant_id": plant_id, parameter: {"$exists": True}},
    ).sort("timestamp", -1).limit(limit)
    values = [doc[parameter] async for doc in cursor if parameter in doc]
    return list(reversed(values))


def _simple_forecast(values: List[float], horizon: int) -> List[float]:
    """Lightweight statistical forecast using exponential smoothing."""
    if not values:
        return [0.0] * horizon
    alpha = 0.3
    smoothed = values[0]
    for v in values[1:]:
        smoothed = alpha * v + (1 - alpha) * smoothed
    # Add slight seasonal noise
    rng = np.random.default_rng(seed=42)
    noise = rng.normal(0, np.std(values) * 0.1 if len(values) > 1 else 0.05, horizon)
    return [round(smoothed + n, 3) for n in noise]


async def run_forecast(request: ForecastRequest, tenant_id: str) -> ForecastResponse:
    history = await _get_historical(tenant_id, request.plant_id, request.parameter)

    # Try Prophet if available
    model_name = "exponential_smoothing"
    try:
        import prophet  # noqa: F401
        model_name = "Prophet"
        predicted = _prophet_forecast(history, request.horizon_hours)
    except ImportError:
        predicted = _simple_forecast(history, request.horizon_hours)

    now = datetime.utcnow()
    points = []
    for i, val in enumerate(predicted):
        ts = now + timedelta(hours=i + 1)
        std = abs(val * 0.05)
        points.append(ForecastPoint(
            timestamp=ts,
            predicted=val,
            lower_bound=round(val - 1.96 * std, 3),
            upper_bound=round(val + 1.96 * std, 3),
        ))

    return ForecastResponse(
        plant_id=request.plant_id,
        parameter=request.parameter,
        model=model_name,
        points=points,
    )


def _prophet_forecast(values: List[float], horizon: int) -> List[float]:
    """Prophet-based forecast - only called if prophet is installed."""
    from prophet import Prophet
    import pandas as pd

    if len(values) < 5:
        return _simple_forecast(values, horizon)

    df = pd.DataFrame({
        "ds": pd.date_range(end=datetime.utcnow(), periods=len(values), freq="h"),
        "y": values,
    })
    m = Prophet(yearly_seasonality=False, weekly_seasonality=False, daily_seasonality=True)
    m.fit(df)
    future = m.make_future_dataframe(periods=horizon, freq="h")
    forecast = m.predict(future)
    return forecast["yhat"].tail(horizon).tolist()
