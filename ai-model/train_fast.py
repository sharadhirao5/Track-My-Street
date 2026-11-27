from ultralytics import YOLO

model = YOLO("runs/detect/train-4/weights/best.pt")

model.train(
    data="dataset_combined_v4/data.yaml",
    epochs=5,
    imgsz=320,
    batch=4,
    workers=2,
    device="cpu",
    freeze=10,
    project="runs/detect",
    name="track_my_street_quick",
    patience=3,
    cache=False,
    plots=False,
    close_mosaic=2
)

print("Quick training completed!")