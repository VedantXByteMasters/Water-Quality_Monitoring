"""Immutable audit log with SHA-256 chaining"""
import json
from datetime import datetime
from fastapi import APIRouter, Depends, Query
from core.database import get_collection
from core.security import require_permission, sha256_hash
from models.schemas import AuditEntry
import uuid

router = APIRouter()


async def write_audit(tenant_id: str, user_id: str, action: str, resource: str, detail: str):
    col = get_collection("audit_log")
    # Get hash of last entry for chain integrity
    last = await col.find_one({"tenant_id": tenant_id}, sort=[("_id", -1)])
    prev_hash = last["hash"] if last else "genesis"
    entry_data = f"{tenant_id}|{user_id}|{action}|{resource}|{detail}|{prev_hash}"
    entry = {
        "entry_id": str(uuid.uuid4()),
        "tenant_id": tenant_id,
        "user_id": user_id,
        "action": action,
        "resource": resource,
        "detail": detail,
        "timestamp": datetime.utcnow().isoformat(),
        "hash": sha256_hash(entry_data),
        "prev_hash": prev_hash,
    }
    await col.insert_one(entry)
    return entry


@router.get("/logs")
async def audit_logs(
    limit: int = Query(default=100, le=1000),
    skip: int = Query(default=0),
    user: dict = Depends(require_permission("view_audit")),
):
    col = get_collection("audit_log")
    cursor = col.find({"tenant_id": user["tenant_id"]}).sort("timestamp", -1).skip(skip).limit(limit)
    results = []
    async for doc in cursor:
        doc["id"] = str(doc.pop("_id"))
        results.append(doc)
    return results


@router.get("/verify")
async def verify_chain(user: dict = Depends(require_permission("view_audit"))):
    """Verify integrity of the audit chain."""
    col = get_collection("audit_log")
    cursor = col.find({"tenant_id": user["tenant_id"]}).sort("timestamp", 1)
    prev_hash = "genesis"
    tampered = []
    async for doc in cursor:
        entry_data = f"{doc['tenant_id']}|{doc['user_id']}|{doc['action']}|{doc['resource']}|{doc['detail']}|{prev_hash}"
        expected = sha256_hash(entry_data)
        if expected != doc["hash"]:
            tampered.append(doc["entry_id"])
        prev_hash = doc["hash"]
    return {"intact": len(tampered) == 0, "tampered_entries": tampered}
