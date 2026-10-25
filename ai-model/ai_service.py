
from pathlib import Path

from predict import detect_potholes as run_detection

BASE_DIR = Path(__file__).resolve().parent
RESULT_FOLDER = BASE_DIR / "uploads" / "results"


def detect_potholes(image_path, output_dir=None):
    destination = Path(output_dir) if output_dir else RESULT_FOLDER
    destination.mkdir(parents=True, exist_ok=True)

    result = run_detection(image_path, str(destination))

    # Preserve severity in the service response.
    severity = result.get("estimated_severity")

    print("AI service severity:", severity)

    return {
        "damage_detected": bool(result.get("damage_detected", False)),
        "total_detections": int(result.get("total_detections", 0)),
        "detections": result.get("detections", []),
        "estimated_severity": severity,
        "annotated_image": result.get("annotated_image"),
    }
