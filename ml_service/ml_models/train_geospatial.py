"""
Train the NADRES outbreak-risk component.

Design goals:
1. Use the actual NADRES sample as the source of truth for the target.
2. Avoid leakage-prone columns such as rating / Month_score.
3. Do NOT train on the sample's corrupted environmental columns.
   The supplied sample contains values far outside the official units/ranges
   documented by NADRES, so these variables are excluded until a clean export
   is available.
4. Evaluate with a district-grouped holdout so the test set contains districts
   not used for fitting. This is more demanding than a random row split.
5. Calibrate probabilities on a separate validation split and select the
   operating threshold on validation, never on the final test set.
6. Export a single sklearn Pipeline so inference in main.py is simple and
   preprocessing is guaranteed to match training.

Current model scope:
    Historical NADRES disease x district risk prior.

Live weather is intentionally NOT fed into this model because the supplied
NADRES sample's weather columns are numerically inconsistent with their
published units. main.py therefore treats live weather as a separate
transparent context signal until a clean historical environmental export is
available.
"""

from __future__ import annotations

import os
from typing import Iterable

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "NADRES v2 Sample Dataset.csv")
EXPORT_PATH = os.path.join(BASE_DIR, "geo_risk_model.pkl")

RANDOM_STATE = 42
TEST_SIZE = 0.20
VALIDATION_SIZE_WITHIN_TRAIN = 0.25  # -> approx 60/20/20 overall

# These are deliberately the fields that can also be supplied by the API.
CATEGORICAL_FEATURES = ["disease_name", "district_name"]
NUMERIC_FEATURES = []
FEATURES = CATEGORICAL_FEATURES + NUMERIC_FEATURES

DISEASE_NORMALIZATION = {
    "African Swine Fever": "african_swine_fever",
    "Anthrax": "anthrax",
    "Babesiosis": "babesiosis",
    "Black quarter": "black_quarter",
    "Bluetongue": "bluetongue",
    "Classical Swine fever": "classical_swine_fever",
    "Enterotoxaemia": "enterotoxaemia",
    "Fascioliasis": "fascioliasis",
    "Foot and mouth disease": "foot_and_mouth",
    "Haemorrhagic septicaemia": "haemorrhagic_septicaemia",
    "Lumpy Skin Diseases": "lumpy_skin_disease",
    "Peste des petits ruminants": "peste_des_petits_ruminants",
    "Sheep & Goat pox": "sheep_goat_pox",
    "Theileriosis": "theileriosis",
    "Trypanosomiasis": "trypanosomiasis",
}

# Do not use these as model predictors. In the supplied sample they are strongly
# tied to the target and/or encode the risk score construction.
EXCLUDED_COLUMNS = {
    "out",
    "rating",
    "Month_score",
    "state_id",
    "state_name",
    "district_id",
    "disease_id",
    "month",
}


def make_pipeline() -> Pipeline:
    """Create the exact preprocessing + classifier pipeline used for training."""
    preprocessor = ColumnTransformer(
        transformers=[
            (
                "categorical",
                Pipeline(
                    steps=[
                        ("imputer", SimpleImputer(strategy="most_frequent")),
                        (
                            "onehot",
                            OneHotEncoder(
                                handle_unknown="ignore",
                                dtype=np.float64,
                            ),
                        ),
                    ]
                ),
                CATEGORICAL_FEATURES,
            )
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )

    base_rf = RandomForestClassifier(
        n_estimators=500,
        max_features="sqrt",
        min_samples_leaf=4,
        class_weight="balanced_subsample",
        random_state=RANDOM_STATE,
        n_jobs=-1,
    )

    return Pipeline(
        steps=[
            ("preprocess", preprocessor),
            ("classifier", base_rf),
        ]
    )


def group_split_indices(
    X: pd.DataFrame,
    y: pd.Series,
    groups: pd.Series,
    test_size: float,
    seed_start: int = RANDOM_STATE,
    min_positive: int = 10,
) -> tuple[np.ndarray, np.ndarray, int]:
    """Find a deterministic group split containing both target classes."""
    for seed in range(seed_start, seed_start + 200):
        splitter = GroupShuffleSplit(
            n_splits=1,
            test_size=test_size,
            random_state=seed,
        )
        train_idx, test_idx = next(splitter.split(X, y, groups=groups))
        test_y = y.iloc[test_idx]
        train_y = y.iloc[train_idx]
        if (
            test_y.nunique() == 2
            and train_y.nunique() == 2
            and int(test_y.sum()) >= min_positive
            and int(train_y.sum()) >= min_positive
        ):
            return train_idx, test_idx, seed
    raise RuntimeError("Could not find a suitable district-grouped split.")


def evaluate(model, X_test, y_test, threshold: float) -> dict:
    probabilities = model.predict_proba(X_test)[:, 1]
    predictions = (probabilities >= threshold).astype(int)

    return {
        "threshold": float(threshold),
        "positive_rate": float(np.mean(y_test)),
        "accuracy": float(accuracy_score(y_test, predictions)),
        "precision": float(precision_score(y_test, predictions, zero_division=0)),
        "recall": float(recall_score(y_test, predictions, zero_division=0)),
        "f1": float(f1_score(y_test, predictions, zero_division=0)),
        "roc_auc": float(roc_auc_score(y_test, probabilities)),
        "pr_auc": float(average_precision_score(y_test, probabilities)),
        "confusion_matrix": confusion_matrix(y_test, predictions),
        "classification_report": classification_report(
            y_test,
            predictions,
            output_dict=True,
            zero_division=0,
        ),
    }


def threshold_table(
    model: CalibratedClassifierCV,
    X_val: pd.DataFrame,
    y_val: pd.Series,
) -> tuple[pd.DataFrame, dict]:
    """Build a readable validation threshold table and select the minimum-cost threshold."""
    probabilities = model.predict_proba(X_val)[:, 1]
    y_true = y_val.to_numpy()
    rows = []

    for threshold in np.linspace(0.10, 0.90, 17):
        predictions = (probabilities >= threshold).astype(int)
        tp = int(np.sum((predictions == 1) & (y_true == 1)))
        tn = int(np.sum((predictions == 0) & (y_true == 0)))
        fp = int(np.sum((predictions == 1) & (y_true == 0)))
        fn = int(np.sum((predictions == 0) & (y_true == 1)))
        coverage = float(np.mean(predictions == 1) * 100.0)
        precision = tp / max(tp + fp, 1)
        recall = tp / max(tp + fn, 1)
        f1 = f1_score(y_true, predictions, zero_division=0)
        cost = (5.0 * fn + 1.0 * fp) / len(y_true)

        rows.append({
            "Threshold": round(float(threshold), 2),
            "Alert Coverage %": round(coverage, 1),
            "Precision %": round(precision * 100, 1),
            "Recall %": round(recall * 100, 1),
            "F1": round(float(f1), 4),
            "False Positives": fp,
            "False Negatives": fn,
            "Risk Cost": round(float(cost), 4),
        })

    table = pd.DataFrame(rows)
    best_row = table.sort_values(
        ["Risk Cost", "False Negatives", "Threshold"],
        ascending=[True, True, True],
    ).iloc[0].to_dict()
    return table, best_row


def print_section(title: str) -> None:
    print("\n" + "=" * 68)
    print(title)
    print("=" * 68)


def warn_about_environment(df: pd.DataFrame) -> None:
    """Report whether common NADRES environment columns look physically valid."""
    checks = {
        "Air_temp": (-20.0, 60.0),
        "Relative_humidity": (0.0, 100.0),
        "Precipitation": (0.0, 1000.0),
    }

    print("\nEnvironmental data quality check:")
    for col, (lo, hi) in checks.items():
        if col not in df.columns:
            print(f"  {col}: MISSING")
            continue
        values = pd.to_numeric(df[col], errors="coerce")
        invalid = ((values < lo) | (values > hi)).sum()
        print(
            f"  {col}: {invalid}/{len(df)} values outside "
            f"expected physical range [{lo}, {hi}]"
        )


def main() -> None:
    print("Loading NADRES v2 dataset...")
    df = pd.read_csv(DATA_PATH)

    required = {"disease_name", "district_name", "out"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Missing required columns: {sorted(missing)}")

    df = df.copy()
    df["disease_name"] = (
        df["disease_name"]
        .astype(str)
        .str.strip()
        .map(DISEASE_NORMALIZATION)
    )
    if df["disease_name"].isna().any():
        raise ValueError("Found unmapped disease_name values in NADRES dataset.")
    df["district_name"] = df["district_name"].astype(str).str.strip()
    df["out"] = pd.to_numeric(df["out"], errors="raise").astype(int)

    bad_target = ~df["out"].isin([0, 1])
    if bad_target.any():
        raise ValueError("Target 'out' must contain only 0/1 in this pipeline.")

    print_section("NADRES DATASET SUMMARY")
    summary_table = pd.DataFrame({
        "Metric": [
            "Rows",
            "Diseases",
            "Districts",
            "Positive outbreak cases",
            "Negative cases",
            "Positive rate",
        ],
        "Value": [
            len(df),
            df["disease_name"].nunique(),
            df["district_name"].nunique(),
            int((df["out"] == 1).sum()),
            int((df["out"] == 0).sum()),
            f"{df['out'].mean() * 100:.2f}%",
        ],
    })
    print(summary_table.to_string(index=False))

    print_section("DISEASE COVERAGE")
    disease_table = (
        df.groupby("disease_name")
        .agg(Records=("out", "size"), Positive_Cases=("out", "sum"), Positive_Rate=("out", "mean"))
        .reset_index()
        .rename(columns={"disease_name": "Disease"})
    )
    disease_table["Positive_Rate"] = (disease_table["Positive_Rate"] * 100).round(2).map(lambda x: f"{x:.2f}%")
    print(disease_table.to_string(index=False))

    warn_about_environment(df)

    # The supplied sample has invalid physical values in its environmental
    # columns. Therefore they are deliberately NOT used in this build.
    X = df[FEATURES].copy()
    y = df["out"].copy()
    groups = df["district_name"].copy()

    print("\nSplitting by district to reduce spatial leakage...")
    train_val_idx, test_idx, test_seed = group_split_indices(
        X,
        y,
        groups,
        TEST_SIZE,
        seed_start=RANDOM_STATE,
        min_positive=10,
    )

    X_train_val = X.iloc[train_val_idx].reset_index(drop=True)
    y_train_val = y.iloc[train_val_idx].reset_index(drop=True)
    groups_train_val = groups.iloc[train_val_idx].reset_index(drop=True)

    X_test = X.iloc[test_idx].reset_index(drop=True)
    y_test = y.iloc[test_idx].reset_index(drop=True)

    train_idx_rel, val_idx_rel, val_seed = group_split_indices(
        X_train_val,
        y_train_val,
        groups_train_val,
        VALIDATION_SIZE_WITHIN_TRAIN,
        seed_start=RANDOM_STATE + 1000,
        min_positive=10,
    )

    X_train = X_train_val.iloc[train_idx_rel].reset_index(drop=True)
    y_train = y_train_val.iloc[train_idx_rel].reset_index(drop=True)
    X_val = X_train_val.iloc[val_idx_rel].reset_index(drop=True)
    y_val = y_train_val.iloc[val_idx_rel].reset_index(drop=True)

    split_table = pd.DataFrame([
        {"Split": "Train", "Rows": len(X_train), "Positive": int(y_train.sum()), "Negative": int((y_train == 0).sum()), "Districts": X_train["district_name"].nunique()},
        {"Split": "Validation", "Rows": len(X_val), "Positive": int(y_val.sum()), "Negative": int((y_val == 0).sum()), "Districts": X_val["district_name"].nunique()},
        {"Split": "Test", "Rows": len(X_test), "Positive": int(y_test.sum()), "Negative": int((y_test == 0).sum()), "Districts": X_test["district_name"].nunique()},
    ])
    print_section("DISTRICT-GROUPED DATA SPLIT")
    print(split_table.to_string(index=False))

    # Calibrate using cross-validation inside the training districts only.
    print("\nTraining and calibrating Random Forest...")
    # The validation districts are reserved for threshold selection, and the
    # final test districts are never touched until the final evaluation.
    print("Calibrating probabilities within the training districts...")
    calibrated_model = CalibratedClassifierCV(
        estimator=make_pipeline(),
        method="sigmoid",
        cv=5,
    )
    calibrated_model.fit(X_train, y_train)

    validation_thresholds, best_threshold_row = threshold_table(
        calibrated_model,
        X_val,
        y_val,
    )
    threshold = float(best_threshold_row["Threshold"])
    threshold_cost = float(best_threshold_row["Risk Cost"])
    threshold_details = {
        "threshold": threshold,
        "cost": threshold_cost,
        "validation_alert_coverage": float(best_threshold_row["Alert Coverage %"]),
        "precision": float(best_threshold_row["Precision %"] / 100.0),
        "recall": float(best_threshold_row["Recall %"] / 100.0),
        "false_positives": int(best_threshold_row["False Positives"]),
        "false_negatives": int(best_threshold_row["False Negatives"]),
    }

    test_metrics = evaluate(calibrated_model, X_test, y_test, threshold)

    print_section("VALIDATION THRESHOLD ANALYSIS")
    print("Cost assumption: False negative = 5 | False positive = 1")
    print(validation_thresholds.to_string(index=False))
    print(f"\nSelected operating threshold: {threshold:.2f}")
    print(f"Validation risk cost: {threshold_cost:.4f}")

    print_section("FINAL HELD-OUT TEST PERFORMANCE")
    metrics_table = pd.DataFrame([
        {"Metric": "Threshold", "Value": f"{test_metrics['threshold']:.2f}"},
        {"Metric": "ROC-AUC", "Value": f"{test_metrics['roc_auc']:.4f}"},
        {"Metric": "PR-AUC", "Value": f"{test_metrics['pr_auc']:.4f}"},
        {"Metric": "Accuracy", "Value": f"{test_metrics['accuracy'] * 100:.2f}%"},
        {"Metric": "Precision", "Value": f"{test_metrics['precision'] * 100:.2f}%"},
        {"Metric": "Recall", "Value": f"{test_metrics['recall'] * 100:.2f}%"},
        {"Metric": "F1 Score", "Value": f"{test_metrics['f1']:.4f}"},
        {"Metric": "Positive rate", "Value": f"{test_metrics['positive_rate'] * 100:.2f}%"},
    ])
    print(metrics_table.to_string(index=False))

    cm = test_metrics["confusion_matrix"]
    confusion_table = pd.DataFrame(
        cm,
        index=["Actual 0", "Actual 1"],
        columns=["Predicted 0", "Predicted 1"],
    )
    print("\nConfusion matrix:")
    print(confusion_table.to_string())

    # Save one object that main.py can directly consume.
    artifact = {
        "risk_model": calibrated_model,
        "risk_threshold": threshold,
        "risk_threshold_cost": threshold_cost,
        "features": FEATURES,
        "categorical_features": CATEGORICAL_FEATURES,
        "numeric_features": NUMERIC_FEATURES,
        "model_type": "nadres_historical_disease_district_risk",
        "target": "out",
        "excluded_columns": sorted(EXCLUDED_COLUMNS),
        "training_scope": {
            "rows": int(len(df)),
            "state": sorted(df["state_name"].dropna().unique().tolist())
            if "state_name" in df.columns
            else [],
            "months": sorted(df["month"].dropna().unique().tolist())
            if "month" in df.columns
            else [],
            "diseases": sorted(df["disease_name"].unique().tolist()),
            "districts": sorted(df["district_name"].unique().tolist()),
        },
        "disease_aliases": DISEASE_NORMALIZATION,
        "environment_status": {
            "used_in_model": False,
            "reason": (
                "Supplied sample environmental columns have values inconsistent "
                "with the published physical units/ranges; use a clean NADRES "
                "environmental export before adding them to the ML model."
            ),
            "checked_columns": [
                "Air_temp",
                "Relative_humidity",
                "Precipitation",
            ],
        },
        "validation": {
            "test_group_split_seed": test_seed,
            "validation_group_split_seed": val_seed,
            "test_metrics": test_metrics,
            "threshold_selection": threshold_details,
        },
    }

    joblib.dump(artifact, EXPORT_PATH)

    print_section("MODEL EXPORT")
    export_table = pd.DataFrame([
        {"Item": "Model artifact", "Value": EXPORT_PATH},
        {"Item": "Operating threshold", "Value": f"{threshold:.2f}"},
        {"Item": "Features", "Value": ", ".join(FEATURES)},
        {"Item": "Model scope", "Value": "NADRES historical disease × district risk prior"},
    ])
    print(export_table.to_string(index=False))
    print("\nModel exported successfully.")


if __name__ == "__main__":
    main()
