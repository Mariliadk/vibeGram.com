import argparse
import csv
import json
import math
import random
from pathlib import Path
from typing import Any, Sequence


def read_csv(path: Path) -> tuple[list[str], list[list[float]], list[float], str]:
    with path.open("r", newline="", encoding="utf-8") as file:
        reader = csv.reader(file)
        header = next(reader, None)
        if not header:
            raise ValueError("Training data is empty")

        feature_names = header[:-1]
        target_name = header[-1]
        features: list[list[float]] = []
        targets: list[float] = []

        for row_number, row in enumerate(reader, start=2):
            if not row:
                continue
            if len(row) != len(header):
                raise ValueError(
                    f"Row {row_number} has {len(row)} values; expected {len(header)}"
                )
            try:
                features.append([float(value) for value in row[:-1]])
                targets.append(float(row[-1]))
            except ValueError as exc:
                raise ValueError(f"Invalid numeric value on row {row_number}") from exc

    if not features:
        raise ValueError("Training data has no rows")
    if not feature_names:
        raise ValueError("Training data must contain at least one feature")
    if any(not math.isfinite(value) for row in features for value in row):
        raise ValueError("Features must contain only finite numbers")
    if any(not math.isfinite(value) for value in targets):
        raise ValueError("Target must contain only finite numbers")
    if any(len(row) != len(feature_names) for row in features):
        raise ValueError("Training rows have inconsistent feature counts")

    return feature_names, features, targets, target_name


def fit_tree(
    features: Sequence[Sequence[float]],
    targets: Sequence[float],
    max_depth: int = 5,
    min_samples_leaf: int = 5,
) -> dict[str, Any]:
    if len(features) != len(targets):
        raise ValueError("Features and targets must have the same number of rows")
    if not features:
        raise ValueError("Cannot train on an empty dataset")
    if max_depth < 0:
        raise ValueError("max_depth cannot be negative")
    if min_samples_leaf < 1:
        raise ValueError("min_samples_leaf must be at least 1")
    feature_count = len(features[0])
    if feature_count == 0 or any(len(row) != feature_count for row in features):
        raise ValueError("Every feature row must have the same nonzero number of columns")

    def build(indices: list[int], depth: int) -> dict[str, Any]:
        values = [targets[index] for index in indices]
        prediction = sum(values) / len(values)
        node: dict[str, Any] = {"value": prediction, "samples": len(indices)}

        if depth >= max_depth or len(indices) < 2 * min_samples_leaf:
            return node

        best_loss = float("inf")
        best_split: tuple[int, float, list[int], list[int]] | None = None

        for feature_index in range(feature_count):
            ordered = sorted(indices, key=lambda index: features[index][feature_index])
            total_sum = sum(targets[index] for index in ordered)
            total_squared_sum = sum(targets[index] ** 2 for index in ordered)
            left_sum = 0.0
            left_squared_sum = 0.0

            for position in range(1, len(ordered)):
                previous_index = ordered[position - 1]
                left_value = targets[previous_index]
                left_sum += left_value
                left_squared_sum += left_value * left_value

                left_count = position
                right_count = len(ordered) - position
                if left_count < min_samples_leaf or right_count < min_samples_leaf:
                    continue

                current_index = ordered[position]
                left_feature = features[previous_index][feature_index]
                right_feature = features[current_index][feature_index]
                if left_feature == right_feature:
                    continue

                right_sum = total_sum - left_sum
                right_squared_sum = total_squared_sum - left_squared_sum
                left_loss = left_squared_sum - left_sum * left_sum / left_count
                right_loss = right_squared_sum - right_sum * right_sum / right_count
                loss = max(0.0, left_loss) + max(0.0, right_loss)

                if loss < best_loss:
                    threshold = (left_feature + right_feature) / 2.0
                    best_loss = loss
                    best_split = (
                        feature_index,
                        threshold,
                        ordered[:position],
                        ordered[position:],
                    )

        if best_split is None:
            return node

        feature_index, threshold, left_indices, right_indices = best_split
        node.update(
            {
                "feature": feature_index,
                "threshold": threshold,
                "left": build(left_indices, depth + 1),
                "right": build(right_indices, depth + 1),
            }
        )
        return node

    return build(list(range(len(features))), 0)


def predict_one(tree: dict[str, Any], row: Sequence[float]) -> float:
    node = tree
    while "feature" in node:
        node = node["left"] if row[node["feature"]] <= node["threshold"] else node["right"]
    return float(node["value"])


def mean_squared_error(actual: Sequence[float], predicted: Sequence[float]) -> float:
    return sum(
        (actual_value - predicted_value) ** 2
        for actual_value, predicted_value in zip(actual, predicted)
    ) / len(actual)


def r_squared(actual: Sequence[float], predicted: Sequence[float]) -> float:
    mean_actual = sum(actual) / len(actual)
    residual = sum(
        (actual_value - predicted_value) ** 2
        for actual_value, predicted_value in zip(actual, predicted)
    )
    total = sum((actual_value - mean_actual) ** 2 for actual_value in actual)
    if total == 0.0:
        return 1.0 if residual == 0.0 else 0.0
    return 1.0 - residual / total


def train_model(
    data_path: Path,
    model_path: Path,
    test_ratio: float = 0.2,
    seed: int = 42,
    max_depth: int = 5,
    min_samples_leaf: int = 5,
) -> dict[str, Any]:
    if not 0.0 < test_ratio < 1.0:
        raise ValueError("test_ratio must be greater than 0 and less than 1")

    feature_names, features, targets, target_name = read_csv(data_path)
    if len(features) < 2:
        raise ValueError("At least two rows are required for train/test evaluation")

    indices = list(range(len(features)))
    random.Random(seed).shuffle(indices)
    test_size = max(1, min(len(indices) - 1, round(len(indices) * test_ratio)))
    test_indices = set(indices[:test_size])
    train_indices = [index for index in indices if index not in test_indices]

    tree = fit_tree(
        [features[index] for index in train_indices],
        [targets[index] for index in train_indices],
        max_depth=max_depth,
        min_samples_leaf=min_samples_leaf,
    )
    predictions = [predict_one(tree, features[index]) for index in indices if index in test_indices]
    actual = [targets[index] for index in indices if index in test_indices]

    model = {
        "model_type": "decision_tree_regressor",
        "feature_names": feature_names,
        "target_name": target_name,
        "tree": tree,
        "metrics": {
            "mse": mean_squared_error(actual, predictions),
            "r_squared": r_squared(actual, predictions),
            "train_rows": len(train_indices),
            "test_rows": len(test_indices),
        },
        "parameters": {
            "max_depth": max_depth,
            "min_samples_leaf": min_samples_leaf,
            "seed": seed,
        },
    }

    model_path.parent.mkdir(parents=True, exist_ok=True)
    with model_path.open("w", encoding="utf-8") as file:
        json.dump(model, file, indent=2)
        file.write("\n")

    return model


def main() -> None:
    project_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description="Train a Decision Tree Regressor.")
    parser.add_argument(
        "--data",
        type=Path,
        default=project_root / "data" / "training_data.csv",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=project_root / "model" / "decision_tree.json",
    )
    parser.add_argument("--test-ratio", type=float, default=0.2)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--max-depth", type=int, default=5)
    parser.add_argument("--min-samples-leaf", type=int, default=5)
    args = parser.parse_args()

    model = train_model(
        args.data,
        args.output,
        test_ratio=args.test_ratio,
        seed=args.seed,
        max_depth=args.max_depth,
        min_samples_leaf=args.min_samples_leaf,
    )
    metrics = model["metrics"]
    print(f"Saved Decision Tree Regressor to {args.output}")
    print(f"Train rows: {metrics['train_rows']}")
    print(f"Test rows: {metrics['test_rows']}")
    print(f"MSE: {metrics['mse']:.6f}")
    print(f"R-squared: {metrics['r_squared']:.6f}")


if __name__ == "__main__":
    main()
