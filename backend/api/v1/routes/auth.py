"""Authentication endpoints: register, login, refresh, me"""
from datetime import timedelta

from fastapi import APIRouter, HTTPException

from core.database import get_collection
from core.security import (
    create_access_token, create_refresh_token,
    decode_token, hash_password, verify_password,
)
from core.config import settings
from models.schemas import TokenResponse, UserLogin, UserRegister

router = APIRouter()


@router.post("/register", status_code=201)
async def register(body: UserRegister):
    col = get_collection("users")
    if await col.find_one({"email": body.email}):
        raise HTTPException(status_code=409, detail="Email already registered")
    doc = body.model_dump()
    doc["password"] = hash_password(body.password)
    result = await col.insert_one(doc)
    return {"id": str(result.inserted_id), "email": body.email}


@router.post("/login", response_model=TokenResponse)
async def login(body: UserLogin):
    col = get_collection("users")
    user = await col.find_one({"email": body.email})
    if not user or not verify_password(body.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    user_id = str(user["_id"])
    return TokenResponse(
        access_token=create_access_token(user_id, user["tenant_id"], user["role"]),
        refresh_token=create_refresh_token(user_id, user["tenant_id"]),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh(refresh_token: str):
    payload = decode_token(refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=401, detail="Not a refresh token")
    col = get_collection("users")
    user = await col.find_one({"_id": payload["sub"]})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    user_id = payload["sub"]
    return TokenResponse(
        access_token=create_access_token(user_id, payload["tenant_id"], user["role"]),
        refresh_token=create_refresh_token(user_id, payload["tenant_id"]),
    )


@router.get("/demo-token", response_model=TokenResponse)
async def demo_token():
    """Demo credentials for testing. tenant_id=demo, role=admin."""
    return TokenResponse(
        access_token=create_access_token("demo_user", "demo", "admin"),
        refresh_token=create_refresh_token("demo_user", "demo"),
    )
