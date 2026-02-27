"""
EnvGuard - AI-Powered Environmental Intelligence SaaS Platform
Main FastAPI Application Entry Point
"""

import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import JSONResponse

from core.config import settings
from core.database import connect_db, disconnect_db
from core.redis_client import init_redis, close_redis
from api.v1.routes import auth, sensors, alerts, forecast, analytics, digital_twin, audit, vision

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s"
)
logger = logging.getLogger("envguard")


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("EnvGuard starting up...")
    await connect_db()
    await init_redis()
    yield
    logger.info("EnvGuard shutting down...")
    await disconnect_db()
    await close_redis()


app = FastAPI(
    title="EnvGuard API",
    description="AI-Powered Environmental Intelligence SaaS Platform",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if settings.ENVIRONMENT == "production":
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.ALLOWED_HOSTS)


@app.middleware("http")
async def request_timing(request: Request, call_next):
    start = time.time()
    response = await call_next(request)
    duration_ms = (time.time() - start) * 1000
    response.headers["X-Process-Time"] = f"{duration_ms:.2f}ms"
    return response


@app.middleware("http")
async def tenant_isolation(request: Request, call_next):
    return await call_next(request)


app.include_router(auth.router,         prefix="/api/v1/auth",         tags=["Auth"])
app.include_router(sensors.router,      prefix="/api/v1/sensors",      tags=["Sensors"])
app.include_router(alerts.router,       prefix="/api/v1/alerts",       tags=["Alerts"])
app.include_router(forecast.router,     prefix="/api/v1/forecast",     tags=["Forecast"])
app.include_router(analytics.router,    prefix="/api/v1/analytics",    tags=["Analytics & ESG"])
app.include_router(digital_twin.router, prefix="/api/v1/digital-twin", tags=["Digital Twin"])
app.include_router(audit.router,        prefix="/api/v1/audit",        tags=["Audit"])
app.include_router(vision.router,       prefix="/api/v1/vision",       tags=["Vision / Camera"])


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "version": "1.0.0", "env": settings.ENVIRONMENT}


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Unhandled error on {request.url}: {exc}", exc_info=True)
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})