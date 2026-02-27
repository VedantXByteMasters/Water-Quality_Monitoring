import pandas as pd
import torch
from torch.utils.data import Dataset
from PIL import Image
import os
import torchvision.transforms as transforms


class WaterDataset(Dataset):
    def __init__(self, csv_file, img_dir, transform=None):
        self.data = pd.read_csv(csv_file)
        self.img_dir = img_dir

        if transform is None:
            self.transform = transforms.Compose([
                transforms.Resize((224, 224)),
                transforms.ToTensor(),
            ])
        else:
            self.transform = transform

        
        unique_classes = sorted(self.data["class_label"].unique())
        self.class_map = {label: idx for idx, label in enumerate(unique_classes)}

        print("Detected classes:", self.class_map)

    def __len__(self):
        return len(self.data)

    def __getitem__(self, idx):
        row = self.data.iloc[idx]

        img_path = os.path.join(self.img_dir, row["image_name"])
        image = Image.open(img_path).convert("RGB")
        image = self.transform(image)

        label = self.class_map[row["class_label"]]

        return image, torch.tensor(label, dtype=torch.long)