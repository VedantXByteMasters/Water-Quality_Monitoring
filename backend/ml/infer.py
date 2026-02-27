import os
import io
import torch
import torch.nn.functional as F
from PIL import Image
import torchvision.transforms as transforms

from .model import WaterQualityModel


# -----------------------------------------------------
# Device configuration
# -----------------------------------------------------

device = torch.device("cpu")


# -----------------------------------------------------
# Model path
# -----------------------------------------------------

MODEL_PATH = os.path.join(
    os.path.dirname(__file__),
    "weights",
    "water_model.pth"
)


# -----------------------------------------------------
# Lazy model loader (loads once only)
# -----------------------------------------------------

_model = None


def _load_model():
    global _model

    if _model is None:
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError(
                f"Model file not found at {MODEL_PATH}. Train the model first."
            )

        model = WaterQualityModel()
        model.load_state_dict(
            torch.load(MODEL_PATH, map_location=device)
        )
        model.to(device)
        model.eval()

        _model = model

    return _model


# -----------------------------------------------------
# Image transformation
# -----------------------------------------------------

transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
])


# -----------------------------------------------------
# Class labels (MUST match dataset training mapping)
# -----------------------------------------------------

class_names = [
    "safe",
    "moderate",
    "polluted"
]


# -----------------------------------------------------
# Prediction function (used in vision.py)
# -----------------------------------------------------

def predict_image(image_bytes: bytes) -> dict:
    """
    Perform classification + regression on image bytes.

    Returns:
        {
            classification: str,
            confidence: float,
            ph_value: float,
            turbidity_estimate_ntu: float,
            method: str
        }
    """

    model = _load_model()

    # Convert bytes to PIL Image
    try:
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception:
        return {
            "classification": "unknown",
            "confidence": 0.0,
            "ph_value": 0.0,
            "turbidity_estimate_ntu": 0.0,
            "method": "mobilenetv2_multi_task",
            "error": "Invalid image input"
        }

    # Transform
    image_tensor = transform(image).unsqueeze(0).to(device)

    with torch.no_grad():
        class_out, reg_out = model(image_tensor)

        # Softmax probabilities
        probs = F.softmax(class_out, dim=1)

        class_idx = torch.argmax(probs, dim=1).item()
        confidence = float(probs[0][class_idx])

        ph_value = float(reg_out[0][0].item())
        turbidity = float(reg_out[0][1].item())

    return {
        "classification": class_names[class_idx],
        "confidence": round(confidence, 4),
        "ph_value": round(ph_value, 2),
        "turbidity_estimate_ntu": round(turbidity, 2),
        "method": "mobilenetv2_multi_task"
    }