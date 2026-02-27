"""Shared Pydantic models for request/response validation"""
from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, EmailStr, Field


# ── Auth ─────────────────────────────────────────────────────────────────────

class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    full_name: str
    tenant_id: str
    role: str = "viewer"


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


# ── Sensor ───────────────────────────────────────────────────────────────────

class SensorReading(BaseModel):
    sensor_id: str
    plant_id: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    ph: Optional[float] = None
    turbidity: Optional[float] = None       # NTU
    dissolved_oxygen: Optional[float] = None  # mg/L
    temperature: Optional[float] = None     # °C
    conductivity: Optional[float] = None    # µS/cm
    ammonia: Optional[float] = None         # mg/L
    nitrate: Optional[float] = None         # mg/L
    heavy_metals: Optional[Dict[str, float]] = None
    flow_rate: Optional[float] = None       # L/s
    image_url: Optional[str] = None


class SensorReadingOut(SensorReading):
    id: str
    tenant_id: str
    classification: Optional[str] = None
    anomaly_score: Optional[float] = None


# ── Alerts ───────────────────────────────────────────────────────────────────

class Alert(BaseModel):
    alert_id: str
    tenant_id: str
    plant_id: str
    sensor_id: str
    severity: str   # critical / high / medium / low
    parameter: str
    value: float
    threshold: float
    message: str
    timestamp: datetime
    resolved: bool = False


# ── Forecast ─────────────────────────────────────────────────────────────────

class ForecastRequest(BaseModel):
    plant_id: str
    parameter: str      # ph, turbidity, do, etc.
    horizon_hours: int = Field(default=24, ge=1, le=72)


class ForecastPoint(BaseModel):
    timestamp: datetime
    predicted: float
    lower_bound: float
    upper_bound: float


class ForecastResponse(BaseModel):
    plant_id: str
    parameter: str
    model: str
    points: List[ForecastPoint]


# ── ESG Analytics ─────────────────────────────────────────────────────────────

class ESGReport(BaseModel):
    tenant_id: str
    period: str
    water_quality_score: float
    compliance_rate: float
    incidents: int
    energy_kwh: float
    co2_tonnes: float
    recycling_rate: float
    regulatory_status: str
    generated_at: datetime = Field(default_factory=datetime.utcnow)


# ── Digital Twin ─────────────────────────────────────────────────────────────

class SimulationRequest(BaseModel):
    plant_id: str
    scenario: str       # e.g. "heavy_rain", "industrial_spill", "equipment_failure"
    parameters: Dict[str, Any] = {}
    duration_hours: int = Field(default=24, ge=1, le=168)


class SimulationResult(BaseModel):
    simulation_id: str
    plant_id: str
    scenario: str
    risk_level: str
    predicted_violations: List[str]
    recommended_actions: List[str]
    timeline: List[Dict[str, Any]]


# ── Audit ─────────────────────────────────────────────────────────────────────

class AuditEntry(BaseModel):
    entry_id: str
    tenant_id: str
    user_id: str
    action: str
    resource: str
    detail: str
    timestamp: datetime
    hash: str           # SHA-256 of previous fields for immutability
