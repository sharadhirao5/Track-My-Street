
from pathlib import Path
import shutil
import yaml

# Project folders
ROOT = Path(__file__).resolve().parent

SOURCES = {
    "pothole": ROOT / "dataset",
    "crack": ROOT / "dataset_crack",
    "waterlogging": ROOT / "dataset_waterlogging",
}

# Use a new folder so earlier output is not overwritten
OUTPUT = ROOT / "dataset_combined_v4"

# Final class IDs
CLASS_IDS = {
    "pothole": 0,
    "crack": 1,
    "waterlogging": 2,
}

SPLITS = {
    "train": ["train"],
    "valid": ["valid", "val", "validation"],
    "test": ["test"],
}


def get_source_class_names(source_name, source_path):
    """Read class names from data.yaml when available."""

    yaml_path = source_path / "data.yaml"

    # Original pothole dataset may not have data.yaml
    if source_name == "pothole" and not yaml_path.exists():
        return {0: "pothole"}

    if not yaml_path.exists():
        raise FileNotFoundError(
            f"Missing data.yaml: {yaml_path}\n"
            "Create data.yaml with the correct class name."
        )

    with open(yaml_path, "r", encoding="utf-8") as file:
        data = yaml.safe_load(file) or {}

    names = data.get("names")

    if isinstance(names, list):
        names = {i: name for i, name in enumerate(names)}

    if not isinstance(names, dict):
        raise ValueError(f"Invalid 'names' field in {yaml_path}")

    return {int(key): str(value).lower() for key, value in names.items()}


def find_split(source_path, split_options):
    """Find an existing train, validation, or test split."""

    for split in split_options:
        image_dir = source_path / split / "images"
        label_dir = source_path / split / "labels"

        if image_dir.is_dir() and label_dir.is_dir():
            return split, image_dir, label_dir

    return None, None, None


def combine_dataset():
    # Validate all sources before creating the output
    for name, source in SOURCES.items():
        if not source.is_dir():
            raise FileNotFoundError(
                f"Dataset folder not found for {name}: {source}"
            )

    if OUTPUT.exists():
        raise FileExistsError(
            f"Output folder already exists:\n{OUTPUT}\n"
            "To protect existing files, change OUTPUT to a new folder name."
        )

    source_names = {
        name: get_source_class_names(name, path)
        for name, path in SOURCES.items()
    }

    # Verify that each source contains the expected class
    for source_name, names in source_names.items():
        expected = source_name

        if expected not in names.values():
            raise ValueError(
                f"{source_name} dataset has unexpected classes: {names}\n"
                f"Expected a class named '{expected}'. Check its data.yaml."
            )

    OUTPUT.mkdir(parents=True)

    copied_images = 0
    copied_labels = 0
    skipped_labels = 0

    try:
        for split_name in SPLITS:
            (OUTPUT / split_name / "images").mkdir(parents=True)
            (OUTPUT / split_name / "labels").mkdir(parents=True)

        for source_name, source_path in SOURCES.items():
            print(f"\nProcessing {source_name}: {source_path}")

            names = source_names[source_name]

            # Find the class ID that matches this dataset
            old_class_ids = [
                class_id
                for class_id, class_name in names.items()
                if class_name == source_name
            ]

            if len(old_class_ids) != 1:
                raise ValueError(
                    f"Expected exactly one '{source_name}' class "
                    f"in {source_path / 'data.yaml'}, found {old_class_ids}"
                )

            old_class_id = old_class_ids[0]
            new_class_id = CLASS_IDS[source_name]

            for target_split, options in SPLITS.items():
                actual_split, image_dir, label_dir = find_split(
                    source_path, options
                )

                if actual_split is None:
                    print(
                        f"Skipping missing {target_split} split "
                        f"for {source_name}"
                    )
                    continue

                image_extensions = {
                    ".jpg", ".jpeg", ".png", ".bmp", ".webp", ".tif", ".tiff"
                }

                for image_path in sorted(image_dir.iterdir()):
                    if not image_path.is_file():
                        continue

                    if image_path.suffix.lower() not in image_extensions:
                        continue

                    label_path = label_dir / f"{image_path.stem}.txt"

                    if not label_path.exists():
                        print(f"Warning: label missing for {image_path.name}")
                        skipped_labels += 1
                        continue

                    # Prefix names to avoid collisions between datasets
                    new_stem = f"{source_name}_{image_path.stem}"
                    destination_image = (
                        OUTPUT / target_split / "images"
                        / f"{new_stem}{image_path.suffix.lower()}"
                    )
                    destination_label = (
                        OUTPUT / target_split / "labels"
                        / f"{new_stem}.txt"
                    )

                    updated_lines = []

                    with open(label_path, "r", encoding="utf-8") as file:
                        for line_number, line in enumerate(file, start=1):
                            line = line.strip()

                            if not line:
                                continue

                            parts = line.split()

                            if len(parts) != 5:
                                raise ValueError(
                                    f"Invalid YOLO bounding-box label "
                                    f"({len(parts)} values): "
                                    f"{label_path}, line {line_number}\n"
                                    "Expected: class_id x_center y_center "
                                    "width height"
                                )

                            try:
                                class_id = int(float(parts[0]))
                                coordinates = [float(v) for v in parts[1:]]
                            except ValueError as error:
                                raise ValueError(
                                    f"Invalid label values in {label_path}, "
                                    f"line {line_number}"
                                ) from error

                            # Each source dataset should contain its own class
                            if class_id != old_class_id:
                                raise ValueError(
                                    f"Unexpected class ID {class_id} in "
                                    f"{label_path}. Expected {old_class_id} "
                                    f"for {source_name}."
                                )

                            if not all(
                                0 <= value <= 1 for value in coordinates
                            ):
                                raise ValueError(
                                    f"Coordinates must be normalized "
                                    f"between 0 and 1: {label_path}"
                                )

                            updated_lines.append(
                                f"{new_class_id} "
                                + " ".join(f"{v:g}" for v in coordinates)
                            )

                    shutil.copy2(image_path, destination_image)

                    with open(
                        destination_label, "w", encoding="utf-8"
                    ) as file:
                        file.write(
                            "\n".join(updated_lines)
                            + ("\n" if updated_lines else "")
                        )

                    copied_images += 1
                    copied_labels += 1

            print(f"Finished processing {source_name}.")

        # Create the combined YOLO data.yaml
        combined_yaml = {
            "path": str(OUTPUT.resolve()),
            "train": "train/images",
            "val": "valid/images",
            "test": "test/images",
            "names": {
                0: "pothole",
                1: "crack",
                2: "waterlogging",
            },
        }

        with open(OUTPUT / "data.yaml", "w", encoding="utf-8") as file:
            yaml.safe_dump(
                combined_yaml,
                file,
                sort_keys=False,
                allow_unicode=True,
            )

        print("\n" + "=" * 45)
        print("DATASET COMBINATION COMPLETED")
        print("=" * 45)
        print(f"Output folder: {OUTPUT}")
        print(f"Images copied: {copied_images}")
        print(f"Labels created: {copied_labels}")
        print(f"Images skipped due to missing labels: {skipped_labels}")
        print("\nClass mapping:")
        print("0 = pothole")
        print("1 = crack")
        print("2 = waterlogging")
        print(f"\nConfiguration: {OUTPUT / 'data.yaml'}")

    except Exception:
        # Keep the original datasets safe. Remove only this new output
        # created by the current run if processing fails.
        shutil.rmtree(OUTPUT, ignore_errors=True)
        raise


if __name__ == "__main__":
    combine_dataset()
