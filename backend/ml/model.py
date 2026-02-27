import torch
import torch.nn as nn
from torchvision import models

class WaterQualityModel(nn.Module):
    def __init__(self):
        super().__init__()

        self.backbone = models.mobilenet_v2(weights="IMAGENET1K_V1")
        in_features = self.backbone.classifier[1].in_features
        self.backbone.classifier = nn.Identity()

        self.classifier_head = nn.Sequential(
            nn.Linear(in_features, 256),
            nn.ReLU(),
            nn.Dropout(0.3),
            nn.Linear(256, 3)  # safe, moderate, polluted
        )

        self.regression_head = nn.Sequential(
            nn.Linear(in_features, 128),
            nn.ReLU(),
            nn.Linear(128, 2)  # pH and turbidity
        )

    def forward(self, x):
        features = self.backbone(x)
        class_out = self.classifier_head(features)
        reg_out = self.regression_head(features)
        return class_out, reg_out