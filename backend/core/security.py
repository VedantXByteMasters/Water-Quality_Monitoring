"""JWT authentication, RBAC, bcrypt hashing"""

import hashlib
import logging
from datetime import datetime, timedelta, timezone
from typing import Dict

import bcrypt
from fastapi import Depends, HTTPException, Security
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from core.config import settings

logger = logging.getLogger(__name__)
bearer_scheme = HTTPBearer()

# ─────────────────────────────────────────────────────────────
# Role-Based Access Control
# ─────────────────────────────────────────────────────────────

ROLES = {
    "admin":    ["read", "write", "delete", "manage_users", "view_audit"],
    "operator": ["read", "write"],
    "viewer":   ["read"],
    "auditor":  ["read", "view_audit"],
}

# ─────────────────────────────────────────────────────────────
# Password Hashing
# ─────────────────────────────────────────────────────────────

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode(), hashed.encode())

# ─────────────────────────────────────────────────────────────
# Token Creation
# ─────────────────────────────────────────────────────────────

def create_token(data: Dict, expires_delta: timedelta) -> str:
    payload = data.copy()
    payload["exp"] = datetime.now(timezone.utc) + expires_delta
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def create_access_token(user_id: str, tenant_id: str, role: str) -> str:
    return create_token(
        {
            "sub": user_id,
            "tenant_id": tenant_id,
            "role": role,
            "type": "access",
        },
        timedelta(minutes=settings.JWT_ACCESS_EXPIRE_MINUTES),
    )


def create_refresh_token(user_id: str, tenant_id: str) -> str:
    return create_token(
        {
            "sub": user_id,
            "tenant_id": tenant_id,
            "type": "refresh",
        },
        timedelta(days=settings.JWT_REFRESH_EXPIRE_DAYS),
    )

# ─────────────────────────────────────────────────────────────
# Token Decoding
# ─────────────────────────────────────────────────────────────

def decode_token(token: str) -> Dict:
    try:
        return jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except JWTError as e:
        logger.warning(f"JWT decode failed: {e}")
        raise HTTPException(status_code=401, detail="Invalid or expired token")

# ─────────────────────────────────────────────────────────────
# Current User Dependency
# ─────────────────────────────────────────────────────────────

async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Security(bearer_scheme),
) -> Dict:
    payload = decode_token(credentials.credentials)

    if payload.get("type") != "access":
        raise HTTPException(status_code=401, detail="Not an access token")

    return payload

# ─────────────────────────────────────────────────────────────
# Permission Enforcement
# ─────────────────────────────────────────────────────────────

def require_permission(permission: str):
    def checker(user: Dict = Depends(get_current_user)):
        role = user.get("role", "viewer")

        if permission not in ROLES.get(role, []):
            raise HTTPException(
                status_code=403,
                detail=f"Permission '{permission}' required"
            )

        return user

    return checker

# ─────────────────────────────────────────────────────────────
# Utility Hash
# ─────────────────────────────────────────────────────────────

def sha256_hash(data: str) -> str:
    return hashlib.sha256(data.encode()).hexdigest()