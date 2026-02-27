"""24-72 hour pollution forecasting endpoints"""
from fastapi import APIRouter, Depends
from core.security import require_permission
from models.schemas import ForecastRequest, ForecastResponse
from services.forecast_service import run_forecast

router = APIRouter()


@router.post("/", response_model=ForecastResponse)
async def forecast(
    body: ForecastRequest,
    user: dict = Depends(require_permission("read")),
):
    return await run_forecast(body, user["tenant_id"])


@router.get("/models")
async def available_models(user: dict = Depends(require_permission("read"))):
    return {
        "models": [
            {"name": "LSTM", "description": "Deep learning time-series model"},
            {"name": "Prophet", "description": "Facebook Prophet seasonal decomposition"},
            {"name": "ARIMA", "description": "Classic statistical baseline"},
        ]
    }
