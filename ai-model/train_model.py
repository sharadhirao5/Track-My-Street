
from ultralytics import YOLO

model = YOLO("yolo11n.pt")

model.train(
    data="dataset_combined_v4/data.yaml",
    epochs=20,
    imgsz=640,
    batch=8
)
