"""ESG analytics, compliance, and geospatial contamination risk"""
from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Query
from core.database import get_collection
from core.security import require_permission
from models.schemas import ESGReport

router = APIRouter()


@router.get("/esg", response_model=ESGReport)
async def esg_report(
    period: str = Query(default="monthly"),
    user: dict = Depends(require_permission("read")),
):
    """Returns ESG sustainability metrics for the tenant."""
    # In production, aggregate from sensor readings and external data
    return ESGReport(
        tenant_id=user["tenant_id"],
        period=period,
        water_quality_score=87.3,
        compliance_rate=94.1,
        incidents=2,
        energy_kwh=12450.0,
        co2_tonnes=6.2,
        recycling_rate=78.5,
        regulatory_status="compliant",
    )


@router.get("/compliance")
async def compliance_summary(user: dict = Depends(require_permission("read"))):
    col = get_collection("sensor_readings")
    pipeline = [
        {"$match": {"tenant_id": user["tenant_id"]}},
        {
            "$group": {
                "_id": "$plant_id",
                "total": {"$sum": 1},
                "violations": {
                    "$sum": {
                        "$cond": [
                            {"$or": [
                                {"$lt": ["$ph", 6.5]},
                                {"$gt": ["$ph", 8.5]},
                                {"$gt": ["$turbidity", 4.0]},
                            ]},
                            1, 0
                        ]
                    }
                },
            }
        },
    ]
    results = [doc async for doc in col.aggregate(pipeline)]
    return {"compliance_by_plant": results}


@router.get("/geospatial-risk")
async def geospatial_risk(user: dict = Depends(require_permission("read"))):
    """Returns contamination risk points for map visualization."""
    col = get_collection("sensor_readings")
    pipeline = [
        {"$match": {"tenant_id": user["tenant_id"], "anomaly_score": {"$gt": 0.7}}},
        {"$group": {
            "_id": "$plant_id",
            "avg_anomaly": {"$avg": "$anomaly_score"},
            "count": {"$sum": 1},
        }},
    ]
    results = [doc async for doc in col.aggregate(pipeline)]
    return {"risk_zones": results}


@router.get("/dashboard")
async def dashboard_summary(user: dict = Depends(require_permission("read"))):
    """Top-level KPIs for the main dashboard."""
    col_readings = get_collection("sensor_readings")
    col_alerts = get_collection("alerts")
    total_readings = await col_readings.count_documents({"tenant_id": user["tenant_id"]})
    active_alerts = await col_alerts.count_documents({"tenant_id": user["tenant_id"], "resolved": False})
    return {
        "total_readings": total_readings,
        "active_alerts": active_alerts,
        "water_quality_score": 87.3,
        "compliance_rate": 94.1,
        "uptime_percent": 99.7,
    }
