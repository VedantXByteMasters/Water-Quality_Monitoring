import os
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import DataLoader
from torchvision import models
from torchvision.models import MobileNet_V2_Weights
from dataset import WaterDataset


# ========================
# Configuration
# ========================
BATCH_SIZE = 550
EPOCHS = 500
LR = 0.001
NUM_CLASSES = 3
MODEL_NAME = "water_model.pth"


# ========================
# Device
# ========================
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
print("Using device:", device)


# ========================
# Paths (Safe Absolute)
# ========================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
CSV_PATH = os.path.join(BASE_DIR, "datasets", "label.csv")
IMG_DIR = os.path.join(BASE_DIR, "datasets", "images")

if not os.path.exists(CSV_PATH):
    raise FileNotFoundError(f"CSV not found: {CSV_PATH}")

if not os.path.exists(IMG_DIR):
    raise FileNotFoundError(f"Image folder not found: {IMG_DIR}")



dataset = WaterDataset(CSV_PATH, IMG_DIR)
loader = DataLoader(dataset, batch_size=BATCH_SIZE, shuffle=True)



weights = MobileNet_V2_Weights.DEFAULT
model = models.mobilenet_v2(weights=weights)
model.classifier[1] = nn.Linear(model.last_channel, NUM_CLASSES)
model = model.to(device)



criterion = nn.CrossEntropyLoss()
optimizer = optim.Adam(model.parameters(), lr=LR)



for epoch in range(EPOCHS):
    model.train()
    running_loss = 0.0

    for images, labels in loader:
        images = images.to(device)
        labels = labels.to(device)

        optimizer.zero_grad()

        outputs = model(images)
        loss = criterion(outputs, labels)

        loss.backward()
        optimizer.step()

        running_loss += loss.item()

    print(f"Epoch [{epoch+1}/{EPOCHS}] Loss: {running_loss/len(loader):.4f}")



torch.save(model.state_dict(), os.path.join(BASE_DIR, MODEL_NAME))
print("Training complete. Model saved.")