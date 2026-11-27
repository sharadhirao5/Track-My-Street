
from pathlib import Path
import shutil

# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

SOURCE = (
    Path.home()
    / "Downloads"
    / "Road crack detection.v1i.yolov11"
)

OUTPUT = Path.home() / "Downloads" / "Road_crack_bbox"

IMAGE_EXTENSIONS = {
    ".jpg", ".jpeg", ".png", ".bmp", ".webp"
}

SPLITS = ["train", "valid", "test"]


# --------------------------------------------------
# CONVERT LABEL FILE
# --------------------------------------------------

def convert_label(source_label, output_label):
    converted = []

    lines = source_label.read_text(
        encoding="utf-8"
    ).splitlines()

    for line_number, line in enumerate(lines, start=1):
        if not line.strip():
            continue

        parts = line.split()

        try:
            class_id = int(parts[0])
            coords = [float(value) for value in parts[1:]]
        except (ValueError, IndexError):
            raise ValueError(
                f"Invalid annotation in {source_label}, "
                f"line {line_number}: {line}"
            )

        # Format 1: Standard YOLO bounding box.
        # class_id x_center y_center width height
        if len(coords) == 4:
            if any(value < 0 or value > 1 for value in coords):
                raise ValueError(
                    f"Bounding-box coordinates must be between 0 and 1: "
                    f"{source_label}, line {line_number}"
                )

            x_center, y_center, width, height = coords

            if width <= 0 or height <= 0:
                raise ValueError(
                    f"Bounding-box width and height must be positive: "
                    f"{source_label}, line {line_number}"
                )

            converted.append(
                f"{class_id} {x_center:.6f} {y_center:.6f} "
                f"{width:.6f} {height:.6f}"
            )
            continue

        # Format 2: YOLO polygon.
        # class_id x1 y1 x2 y2 x3 y3 ...
        if len(coords) < 6 or len(coords) % 2 != 0:
            raise ValueError(
                f"Unsupported annotation format in {source_label}, "
                f"line {line_number}. Found {len(parts)} values."
            )

        if any(value < 0 or value > 1 for value in coords):
            raise ValueError(
                f"Polygon coordinates must be between 0 and 1: "
                f"{source_label}, line {line_number}"
            )

        xs = coords[0::2]
        ys = coords[1::2]

        x_min = min(xs)
        x_max = max(xs)
        y_min = min(ys)
        y_max = max(ys)

        x_center = (x_min + x_max) / 2
        y_center = (y_min + y_max) / 2
        width = x_max - x_min
        height = y_max - y_min

        if width <= 0 or height <= 0:
            raise ValueError(
                f"Polygon produces an invalid bounding box: "
                f"{source_label}, line {line_number}"
            )

        converted.append(
            f"{class_id} {x_center:.6f} {y_center:.6f} "
            f"{width:.6f} {height:.6f}"
        )

    output_label.parent.mkdir(
        parents=True,
        exist_ok=True
    )

    output_label.write_text(
        "\n".join(converted) + ("\n" if converted else ""),
        encoding="utf-8"
    )


# --------------------------------------------------
# CONVERT DATASET
# --------------------------------------------------

def main():
    print("Starting crack annotation conversion...")

    if not SOURCE.is_dir():
        raise FileNotFoundError(
            f"Source dataset folder not found:\n{SOURCE}"
        )

    if OUTPUT.exists() and any(OUTPUT.iterdir()):
        raise FileExistsError(
            f"Output folder already contains files:\n{OUTPUT}\n"
            "Rename or move that folder before running again."
        )

    OUTPUT.mkdir(
        parents=True,
        exist_ok=True
    )

    converted_images = 0
    converted_labels = 0
    skipped_splits = []

    for split in SPLITS:
        source_images = SOURCE / split / "images"
        source_labels = SOURCE / split / "labels"

        # Support a source dataset that calls validation "val".
        if split == "valid" and not source_images.is_dir():
            source_images = SOURCE / "val" / "images"
            source_labels = SOURCE / "val" / "labels"

        if not source_images.is_dir():
            print(f"Split not found, skipping: {split}")
            skipped_splits.append(split)
            continue

        if not source_labels.is_dir():
            raise FileNotFoundError(
                f"Labels folder not found for split '{split}':\n"
                f"{source_labels}"
            )

        destination_images = OUTPUT / split / "images"
        destination_labels = OUTPUT / split / "labels"

        destination_images.mkdir(
            parents=True,
            exist_ok=True
        )
        destination_labels.mkdir(
            parents=True,
            exist_ok=True
        )

        print(f"\nProcessing {split}...")

        for image_path in sorted(source_images.iterdir()):
            if image_path.suffix.lower() not in IMAGE_EXTENSIONS:
                continue

            label_path = source_labels / f"{image_path.stem}.txt"

            if not label_path.is_file():
                raise FileNotFoundError(
                    f"Missing label file for image:\n{image_path}\n"
                    f"Expected:\n{label_path}"
                )

            destination_image = (
                destination_images / image_path.name
            )
            destination_label = (
                destination_labels / f"{image_path.stem}.txt"
            )

            # Convert label first. Only copy image after it succeeds.
            convert_label(
                label_path,
                destination_label
            )

            shutil.copy2(
                image_path,
                destination_image
            )

            converted_images += 1
            converted_labels += 1

        print(f"Completed {split} split.")

    # Copy metadata if available.
    source_yaml = SOURCE / "data.yaml"

    if source_yaml.is_file():
        shutil.copy2(
            source_yaml,
            OUTPUT / "source_data.yaml"
        )

    print("\n----------------------------------")
    print("CONVERSION COMPLETED")
    print("----------------------------------")
    print(f"Images converted: {converted_images}")
    print(f"Label files converted: {converted_labels}")
    print(f"Output folder: {OUTPUT}")

    if skipped_splits:
        print(f"Splits not found: {skipped_splits}")

    print(
        "\nPolygon annotations were converted to bounding boxes. "
        "Existing bounding-box annotations were retained."
    )


if __name__ == "__main__":
    main()
