
from pathlib import Path

import cv2
from ultralytics import YOLO

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "best.pt"
OUTPUT_DIR = BASE_DIR / "uploads" / "results"

CONFIDENCE_THRESHOLD = 0.45
NMS_IOU_THRESHOLD = 0.45
MAX_DETECTIONS = 30

ROAD_DAMAGE_CLASSES = {"pothole", "potholes"}
SEVERITY_LEVELS = ["Low", "Medium", "High", "Critical"]

if not MODEL_PATH.exists():
    raise FileNotFoundError(f"YOLO model not found: {MODEL_PATH}")

model = YOLO(str(MODEL_PATH))

print("YOLO model loaded:", MODEL_PATH)
print("Model classes:", model.names)


def get_class_name(class_id):
    if isinstance(model.names, dict):
        name = model.names.get(class_id, str(class_id))
    else:
        name = model.names[class_id]

    return str(name).strip().lower().replace("-", "_").replace(" ", "_")


def estimate_severity(detections, image_width, image_height):
    """
    Heuristic severity estimate based on the largest detected
    pothole box relative to the image and the number of detections.
    """

    if not detections or image_width <= 0 or image_height <= 0:
        return None

    image_area = image_width * image_height
    largest_area_ratio = 0.0

    for detection in detections:
        box = detection["bounding_box"]

        width = max(0, box["x2"] - box["x1"])
        height = max(0, box["y2"] - box["y1"])

        ratio = (width * height) / image_area
        largest_area_ratio = max(largest_area_ratio, ratio)

    if largest_area_ratio >= 0.15:
        severity = "Critical"
    elif largest_area_ratio >= 0.05:
        severity = "High"
    elif largest_area_ratio >= 0.01:
        severity = "Medium"
    else:
        severity = "Low"

    # Four or more detections increase the estimate by one level.
    if len(detections) >= 4:
        index = SEVERITY_LEVELS.index(severity)
        severity = SEVERITY_LEVELS[
            min(index + 1, len(SEVERITY_LEVELS) - 1)
        ]

    return severity


def detect_potholes(image_path, output_dir=None):
    image_path = Path(image_path)

    if not image_path.is_file():
        raise FileNotFoundError(f"Image not found: {image_path}")

    image = cv2.imread(str(image_path))

    if image is None:
        raise ValueError("Could not read the uploaded image.")

    output_folder = Path(output_dir) if output_dir else OUTPUT_DIR
    output_folder.mkdir(parents=True, exist_ok=True)

    results = model.predict(
        source=image,
        conf=CONFIDENCE_THRESHOLD,
        iou=NMS_IOU_THRESHOLD,
        max_det=MAX_DETECTIONS,
        verbose=False,
    )

    detections = []

    for result in results:
        if result.boxes is None:
            continue

        for box in result.boxes:
            class_id = int(box.cls[0].item())
            class_name = get_class_name(class_id)
            confidence = float(box.conf[0].item())

            # Ignore classes outside the pothole scope.
            if class_name not in ROAD_DAMAGE_CLASSES:
                continue

            x1, y1, x2, y2 = box.xyxy[0].tolist()

            confidence_label = (
                "High" if confidence >= 0.80
                else "Medium" if confidence >= 0.65
                else "Low"
            )

            detections.append({
                "class": class_name,
                "confidence": round(confidence, 4),
                "confidence_label": confidence_label,
                "bounding_box": {
                    "x1": round(x1, 2),
                    "y1": round(y1, 2),
                    "x2": round(x2, 2),
                    "y2": round(y2, 2),
                },
            })

    estimated_severity = estimate_severity(
        detections,
        image_width=image.shape[1],
        image_height=image.shape[0],
    )

    print("Potholes detected:", len(detections))
    print("Calculated severity:", estimated_severity)

    annotated_image = image.copy()

    for detection in detections:
        box = detection["bounding_box"]
        x1, y1 = int(box["x1"]), int(box["y1"])
        x2, y2 = int(box["x2"]), int(box["y2"])

        label = (
            f'{detection["class"]} '
            f'{detection["confidence"]:.2f}'
        )

        cv2.rectangle(
            annotated_image, (x1, y1), (x2, y2), (255, 0, 0), 2
        )

        cv2.putText(
            annotated_image,
            label,
            (x1, max(y1 - 8, 20)),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.6,
            (255, 0, 0),
            2,
            cv2.LINE_AA,
        )

    output_path = output_folder / f"detected_{image_path.name}"

    if not cv2.imwrite(str(output_path), annotated_image):
        raise OSError(f"Could not save result image: {output_path}")

    return {
        "damage_detected": len(detections) > 0,
        "total_detections": len(detections),
        "detections": detections,
        "estimated_severity": estimated_severity,
        "annotated_image": str(output_path),
    }
