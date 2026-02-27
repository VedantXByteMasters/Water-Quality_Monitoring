"""
Vision analysis endpoints:
  POST /vision/upload
  POST /vision/rtsp/snapshot
  GET  /vision/rtsp/status
  GET  /vision/history
  GET  /vision/webcam
"""

import logging
from datetime import datetime
import numpy as np
from bson import ObjectId
from ml.infer import predict_image
from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    BackgroundTasks,
)
from fastapi.responses import StreamingResponse

from core.database import get_collection
from core.security import require_permission
from core.report_service import generate_reports
from core.alert_service import (
    send_email,
    send_telegram,
    start_repeating_alert,
    stop_repeating_alert,
)

logger = logging.getLogger(__name__)
router = APIRouter()


# ─────────────────────────────────────────────
# Utility
# ─────────────────────────────────────────────

def convert_objectids(data):
    if isinstance(data, dict):
        return {k: convert_objectids(v) for k, v in data.items()}
    elif isinstance(data, list):
        return [convert_objectids(i) for i in data]
    elif isinstance(data, ObjectId):
        return str(data)
    return data


# ─────────────────────────────────────────────
# Image Analysis (Turbidity + pH)
# ─────────────────────────────────────────────

def _analyse_image_bytes(img_bytes: bytes) -> dict:
    try:
        import cv2
        nparr = np.frombuffer(img_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("Invalid image")
        return _cv2_analysis(img)
    except Exception:
        return {
            "classification": "unknown",
            "confidence": 0.0,
            "turbidity_estimate_ntu": 0,
            "ph_value": 7.0,
            "clarity_score": 0,
            "method": "fallback",
            "notes": ["opencv not installed or invalid image"],
        }


def _cv2_analysis(img) -> dict:
    import cv2

    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    mean_v = float(np.mean(hsv[:, :, 2]))
    brightness = mean_v / 255.0

    turbidity = round(max(0, (1.0 - brightness) * 10), 2)

    if turbidity > 7:
        classification = "heavily_polluted"
    elif turbidity > 4:
        classification = "moderately_polluted"
    elif turbidity > 1.5:
        classification = "slightly_polluted"
    else:
        classification = "clean"

    # Estimated pH (visual heuristic only)
    ph_value = round(4 + (brightness * 4), 2)

    clarity_score = int(brightness * 100)

    return {
        "classification": classification,
        "confidence": 0.85,
        "turbidity_estimate_ntu": turbidity,
        "ph_value": ph_value,
        "clarity_score": clarity_score,
        "method": "opencv_visual_analysis",
    }


# ─────────────────────────────────────────────
# Webcam Streaming
# ─────────────────────────────────────────────

def _generate_webcam_frames():
    import cv2
    cap = cv2.VideoCapture(0)

    if not cap.isOpened():
        raise RuntimeError("Cannot access webcam")

    while True:
        ret, frame = cap.read()
        if not ret:
            break

        _, buffer = cv2.imencode(".jpg", frame)
        frame_bytes = buffer.tobytes()

        yield (
            b"--frame\r\n"
            b"Content-Type: image/jpeg\r\n\r\n"
            + frame_bytes
            + b"\r\n"
        )

    cap.release()


@router.get("/webcam")
async def webcam_stream(
    user: dict = Depends(require_permission("read"))
):
    return StreamingResponse(
        _generate_webcam_frames(),
        media_type="multipart/x-mixed-replace; boundary=frame",
    )


# ─────────────────────────────────────────────
# Upload Endpoint (Full Alerts + Reports)
# ─────────────────────────────────────────────

@router.post("/upload")
async def upload_image_analysis(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    sensor_id: str = Form(default="manual"),
    plant_id: str = Form(default="unknown"),
    user: dict = Depends(require_permission("write")),
):
    img_bytes = await file.read()
    analysis = _analyse_image_bytes(img_bytes)

    doc = {
        "tenant_id": user["tenant_id"],
        "sensor_id": sensor_id,
        "plant_id": plant_id,
        "source": "upload",
        "analysis": analysis,
        "timestamp": datetime.utcnow(),
    }

    col = get_collection("vision_analyses")
    result = await col.insert_one(doc)
    doc["_id"] = result.inserted_id

    csv_path, pdf_path = generate_reports(doc)

    classification = analysis["classification"]
    turbidity = analysis["turbidity_estimate_ntu"]
    ph_value = analysis["ph_value"]

    alert_message = (
        f"WATER QUALITY ALERT\n"
        f"Plant: {plant_id}\n"
        f"Sensor: {sensor_id}\n"
        f"Classification: {classification}\n"
        f"Turbidity: {turbidity} NTU\n"
        f"pH Value: {ph_value}\n"
        f"Time: {doc['timestamp']}"
    )

    if classification == "moderately_polluted":
        background_tasks.add_task(send_email, "Moderate Pollution Alert", alert_message, [csv_path, pdf_path])
        background_tasks.add_task(send_telegram, alert_message)

    if classification == "heavily_polluted":
        background_tasks.add_task(send_email, "Severe Pollution Alert", alert_message, [csv_path, pdf_path])
        background_tasks.add_task(start_repeating_alert, user["tenant_id"], alert_message)

    if classification == "clean":
        background_tasks.add_task(stop_repeating_alert, user["tenant_id"])

    return convert_objectids(doc)


# ─────────────────────────────────────────────
# RTSP
# ─────────────────────────────────────────────

def _grab_rtsp_frame(rtsp_url: str) -> bytes:
    import cv2
    cap = cv2.VideoCapture(rtsp_url)
    if not cap.isOpened():
        raise RuntimeError("Cannot open RTSP stream")

    ret, frame = cap.read()
    cap.release()

    if not ret:
        raise RuntimeError("Failed to read RTSP frame")

    success, buf = cv2.imencode(".jpg", frame)
    if not success:
        raise RuntimeError("Encoding failed")

    return buf.tobytes()


@router.post("/rtsp/snapshot")
async def rtsp_snapshot(
    rtsp_url: str = Form(...),
    sensor_id: str = Form(default="rtsp"),
    plant_id: str = Form(default="unknown"),
    user: dict = Depends(require_permission("write")),
):
    img_bytes = _grab_rtsp_frame(rtsp_url)
    analysis = _analyse_image_bytes(img_bytes)

    doc = {
        "tenant_id": user["tenant_id"],
        "sensor_id": sensor_id,
        "plant_id": plant_id,
        "source": "rtsp",
        "analysis": analysis,
        "timestamp": datetime.utcnow(),
    }

    col = get_collection("vision_analyses")
    result = await col.insert_one(doc)
    doc["_id"] = result.inserted_id

    return convert_objectids(doc)


@router.get("/rtsp/status")
async def rtsp_status(
    rtsp_url: str,
    user: dict = Depends(require_permission("read")),
):
    try:
        _grab_rtsp_frame(rtsp_url)
        return {"status": "online"}
    except Exception as e:
        return {"status": "offline", "error": str(e)}


# ─────────────────────────────────────────────
# History
# ─────────────────────────────────────────────

@router.get("/history")
async def vision_history(
    limit: int = 50,
    user: dict = Depends(require_permission("read")),
):
    col = get_collection("vision_analyses")
    cursor = col.find({"tenant_id": user["tenant_id"]}).sort("timestamp", -1).limit(limit)

    results = []
    async for doc in cursor:
        results.append(convert_objectids(doc))

    return results