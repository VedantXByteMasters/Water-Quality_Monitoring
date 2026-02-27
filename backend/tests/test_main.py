"""
EnvGuard Test Suite
Run: pytest
"""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime

# ── Security tests ─────────────────────────────────────────────────────────

def test_password_hashing():
    from core.security import hash_password, verify_password
    hashed = hash_password("SecurePass123!")
    assert verify_password("SecurePass123!", hashed)
    assert not verify_password("WrongPassword", hashed)


def test_jwt_create_decode():
    from core.security import create_access_token, decode_token
    token = create_access_token("user1", "tenant1", "admin")
    payload = decode_token(token)
    assert payload["sub"] == "user1"
    assert payload["tenant_id"] == "tenant1"
    assert payload["role"] == "admin"
    assert payload["type"] == "access"


def test_jwt_invalid_token():
    from core.security import decode_token
    from fastapi import HTTPException
    with pytest.raises(HTTPException) as exc:
        decode_token("not.a.valid.token")
    assert exc.value.status_code == 401


def test_sha256_hash():
    from core.security import sha256_hash
    h = sha256_hash("test")
    assert len(h) == 64
    assert h == sha256_hash("test")
    assert h != sha256_hash("other")


def test_rbac_roles():
    from core.security import ROLES
    assert "read" in ROLES["viewer"]
    assert "write" in ROLES["operator"]
    assert "manage_users" in ROLES["admin"]
    assert "write" not in ROLES["viewer"]
    assert "manage_users" not in ROLES["operator"]


# ── AI Service tests ────────────────────────────────────────────────────────

def _make_reading(**kwargs):
    from models.schemas import SensorReading
    defaults = dict(sensor_id="s1", plant_id="p1", timestamp=datetime.utcnow())
    defaults.update(kwargs)
    return SensorReading(**defaults)


def test_classify_clean_water():
    from services.ai_service import _rule_based_classify
    r = _make_reading(ph=7.0, turbidity=1.5, dissolved_oxygen=7.0, ammonia=0.2)
    assert _rule_based_classify(r) == "clean"


def test_classify_critical_pollution():
    from services.ai_service import _rule_based_classify
    r = _make_reading(ph=4.5, turbidity=15.0, dissolved_oxygen=0.5, ammonia=6.0)
    assert _rule_based_classify(r) == "critically_polluted"


def test_classify_moderate():
    from services.ai_service import _rule_based_classify
    r = _make_reading(ph=6.0, turbidity=3.0)
    result = _rule_based_classify(r)
    assert result in ("slightly_polluted", "moderately_polluted")


def test_anomaly_low():
    from services.ai_service import _rule_based_anomaly
    r = _make_reading(ph=7.0, turbidity=1.0, dissolved_oxygen=8.0, ammonia=0.1)
    assert _rule_based_anomaly(r) == 0.0


def test_anomaly_high():
    from services.ai_service import _rule_based_anomaly
    r = _make_reading(ph=3.0, turbidity=25.0, dissolved_oxygen=0.2, ammonia=12.0)
    assert _rule_based_anomaly(r) == 1.0


# ── Alert service tests ─────────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_evaluate_no_alerts():
    from services.alert_service import evaluate_thresholds
    r = _make_reading(ph=7.0, turbidity=1.5, dissolved_oxygen=7.0, ammonia=0.3)
    with patch("services.alert_service.get_collection") as mock_col, \
         patch("services.alert_service.publish", new_callable=AsyncMock):
        mock_col.return_value.insert_one = AsyncMock()
        alerts = await evaluate_thresholds(r, "tenant1")
    assert alerts == []


@pytest.mark.asyncio
async def test_evaluate_creates_alert():
    from services.alert_service import evaluate_thresholds
    r = _make_reading(ph=4.0)  # Violates pH threshold
    with patch("services.alert_service.get_collection") as mock_col, \
         patch("services.alert_service.publish", new_callable=AsyncMock):
        mock_col.return_value.insert_one = AsyncMock()
        alerts = await evaluate_thresholds(r, "tenant1")
    assert len(alerts) >= 1


def test_severity_calculation():
    from services.alert_service import _severity
    assert _severity(0.6) == "critical"
    assert _severity(0.3) == "high"
    assert _severity(0.15) == "medium"
    assert _severity(0.05) == "low"


# ── Simulation service tests ─────────────────────────────────────────────────

@pytest.mark.asyncio
async def test_simulation_heavy_rain():
    from services.simulation_service import run_simulation
    from models.schemas import SimulationRequest
    req = SimulationRequest(plant_id="p1", scenario="heavy_rain", duration_hours=12)
    result = await run_simulation(req, "tenant1")
    assert result.scenario == "heavy_rain"
    assert result.risk_level in ("low", "medium", "high", "critical")
    assert len(result.timeline) > 0


@pytest.mark.asyncio
async def test_simulation_chemical_leak():
    from services.simulation_service import run_simulation
    from models.schemas import SimulationRequest
    req = SimulationRequest(plant_id="p1", scenario="chemical_leak", duration_hours=24)
    result = await run_simulation(req, "tenant1")
    assert result.risk_level in ("high", "critical")
    assert len(result.predicted_violations) > 0
    assert len(result.recommended_actions) > 0


@pytest.mark.asyncio
async def test_simulation_clean_scenario():
    from services.simulation_service import run_simulation
    from models.schemas import SimulationRequest
    req = SimulationRequest(plant_id="p1", scenario="power_outage", duration_hours=6)
    result = await run_simulation(req, "tenant1")
    assert result.simulation_id is not None


# ── Forecast service tests ────────────────────────────────────────────────────

def test_simple_forecast():
    from services.forecast_service import _simple_forecast
    values = [7.0, 7.1, 6.9, 7.2, 7.0]
    result = _simple_forecast(values, 24)
    assert len(result) == 24
    assert all(isinstance(v, float) for v in result)


def test_simple_forecast_empty():
    from services.forecast_service import _simple_forecast
    result = _simple_forecast([], 10)
    assert len(result) == 10
    assert all(v == 0.0 for v in result)


@pytest.mark.asyncio
async def test_run_forecast():
    from services.forecast_service import run_forecast
    from models.schemas import ForecastRequest
    req = ForecastRequest(plant_id="p1", parameter="ph", horizon_hours=24)
    with patch("services.forecast_service._get_historical", new_callable=AsyncMock) as mock_hist:
        mock_hist.return_value = [7.0, 7.1, 6.9, 7.2, 7.0, 7.1, 7.0] * 5
        result = await run_forecast(req, "tenant1")
    assert result.plant_id == "p1"
    assert result.parameter == "ph"
    assert len(result.points) == 24
    assert all(p.lower_bound <= p.predicted <= p.upper_bound for p in result.points)


# ── Schema validation tests ──────────────────────────────────────────────────

def test_sensor_reading_valid():
    r = _make_reading(ph=7.0, turbidity=2.0)
    assert r.sensor_id == "s1"
    assert r.ph == 7.0


def test_user_register_valid():
    from models.schemas import UserRegister
    u = UserRegister(email="test@example.com", password="Secure123!", full_name="Test User", tenant_id="t1")
    assert u.role == "viewer"


def test_forecast_request_defaults():
    from models.schemas import ForecastRequest
    r = ForecastRequest(plant_id="p1", parameter="ph")
    assert r.horizon_hours == 24


# ── Config tests ─────────────────────────────────────────────────────────────

def test_settings_defaults():
    from core.config import Settings
    s = Settings()
    assert s.JWT_ALGORITHM == "HS256"
    assert s.JWT_ACCESS_EXPIRE_MINUTES == 30
    assert s.MONGODB_DB == "envguard"
