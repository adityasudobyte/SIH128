"""
Deployable NADRES geospatial model trainer.

Self-contained: no dependency on eval_geo.py and no JSON/CSV outputs.
It performs repeated district-grouped model selection, chooses an operating
threshold on validation districts only, evaluates on an untouched geographic
test set, and exports geo_risk_model.pkl.

Runtime contract:
    disease_name + district_name

This is a historical NADRES disease x district risk prior. It is NOT the full
NADRES environmental forecasting model because the supplied sample is
June-only and the current API does not provide a reproducible full NADRES
environmental feature vector.
"""

from __future__ import annotations

from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import xgboost as xgb

from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "NADRES v2 Sample Dataset.csv"
if not DATA_PATH.exists():
    DATA_PATH = BASE_DIR / "NADRES v2 Sample Dataset(1).csv"
EXPORT_PATH = BASE_DIR / "geo_risk_model.pkl"

SEED = 42
SELECTION_SPLITS = 7
FINAL_TEST_SIZE = 0.20
VALIDATION_SIZE = 0.25
MIN_POSITIVES = 5
MIN_REQUIRED_RECALL = 0.80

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

FEATURES = ["disease_name", "district_name"]


def make_pipeline(estimator) -> Pipeline:
    preprocessor = ColumnTransformer(
        transformers=[
            (
                "categorical",
                Pipeline(
                    steps=[
                        ("imputer", SimpleImputer(strategy="most_frequent")),
                        ("onehot", OneHotEncoder(handle_unknown="ignore")),
                    ]
                ),
                FEATURES,
            )
        ],
        remainder="drop",
    )
    return Pipeline(
        steps=[
            ("preprocess", preprocessor),
            ("classifier", estimator),
        ]
    )


def model_suite() -> dict:
    return {
        "LogisticRegression": LogisticRegression(
            max_iter=2000,
            class_weight="balanced",
            random_state=SEED,
        ),
        "RandomForest": RandomForestClassifier(
            n_estimators=500,
            max_features="sqrt",
            min_samples_leaf=3,
            class_weight="balanced_subsample",
            random_state=SEED,
            n_jobs=-1,
        ),
        "XGBoost": xgb.XGBClassifier(
            n_estimators=250,
            max_depth=4,
            learning_rate=0.05,
            subsample=0.85,
            colsample_bytree=0.80,
            reg_lambda=2.0,
            objective="binary:logistic",
            eval_metric="logloss",
            random_state=SEED,
            n_jobs=-1,
        ),
    }


def prepare_data() -> pd.DataFrame:
    if not DATA_PATH.exists():
        raise FileNotFoundError(
            "NADRES dataset not found. Put 'NADRES v2 Sample Dataset.csv' "
            "beside train_geospatial.py."
        )

    df = pd.read_csv(DATA_PATH)
    required = {"disease_name", "district_name", "out"}
    missing = required - set(df.columns)
    if missing:
        raise ValueError(f"Missing required columns: {sorted(missing)}")

    df = df.copy()
    df["disease_name"] = (
        df["disease_name"].astype(str).str.strip().map(DISEASE_NORMALIZATION)
    )
    if df["disease_name"].isna().any():
        raise ValueError("Found an unmapped disease_name in the dataset.")

    df["district_name"] = df["district_name"].astype(str).str.strip()
    df["out"] = pd.to_numeric(df["out"], errors="raise").astype(int)
    if not df["out"].isin([0, 1]).all():
        raise ValueError("Target 'out' must contain only 0 and 1.")
    return df


def grouped_split(df: pd.DataFrame, test_size: float, seed_start: int):
    for seed in range(seed_start, seed_start + 500):
        splitter = GroupShuffleSplit(
            n_splits=1,
            test_size=test_size,
            random_state=seed,
        )
        train_idx, holdout_idx = next(
            splitter.split(
                df[FEATURES],
                df["out"],
                groups=df["district_name"],
            )
        )
        y_train = df.iloc[train_idx]["out"]
        y_holdout = df.iloc[holdout_idx]["out"]
        if (
            y_train.nunique() == 2
            and y_holdout.nunique() == 2
            and int(y_train.sum()) >= MIN_POSITIVES
            and int(y_holdout.sum()) >= MIN_POSITIVES
        ):
            return train_idx, holdout_idx, seed
    raise RuntimeError("Could not create a valid district-grouped split.")


def ranking(model, df: pd.DataFrame) -> tuple[float, float]:
    probability = model.predict_proba(df[FEATURES])[:, 1]
    return (
        float(average_precision_score(df["out"], probability)),
        float(roc_auc_score(df["out"], probability)),
    )


def choose_threshold(model: Pipeline, validation: pd.DataFrame):
    probability = model.predict_proba(validation[FEATURES])[:, 1]
    truth = validation["out"].to_numpy()
    rows = []

    for threshold in sorted(set([0.0, 1.0, *probability.tolist()])):
        prediction = (probability >= threshold).astype(int)
        tp = int(((prediction == 1) & (truth == 1)).sum())
        fp = int(((prediction == 1) & (truth == 0)).sum())
        fn = int(((prediction == 0) & (truth == 1)).sum())
        precision = tp / max(tp + fp, 1)
        recall = tp / max(tp + fn, 1)
        f1 = f1_score(truth, prediction, zero_division=0)
        risk_cost = (5.0 * fn + fp) / len(truth)
        rows.append((threshold, precision, recall, f1, risk_cost, fp, fn))

    eligible = [row for row in rows if row[2] >= MIN_REQUIRED_RECALL]
    if not eligible:
        raise RuntimeError(
            f"No validation threshold achieved recall >= {MIN_REQUIRED_RECALL:.0%}."
        )

    best = sorted(
        eligible,
        key=lambda row: (row[4], -row[1], -row[0]),
    )[0]

    return best[0], {
        "precision": best[1],
        "recall": best[2],
        "f1": best[3],
        "risk_cost": best[4],
        "fp": best[5],
        "fn": best[6],
    }


def evaluate(model: Pipeline, test: pd.DataFrame, threshold: float) -> dict:
    probability = model.predict_proba(test[FEATURES])[:, 1]
    prediction = (probability >= threshold).astype(int)
    truth = test["out"]
    return {
        "threshold": float(threshold),
        "roc_auc": float(roc_auc_score(truth, probability)),
        "pr_auc": float(average_precision_score(truth, probability)),
        "accuracy": float(accuracy_score(truth, prediction)),
        "precision": float(precision_score(truth, prediction, zero_division=0)),
        "recall": float(recall_score(truth, prediction, zero_division=0)),
        "f1": float(f1_score(truth, prediction, zero_division=0)),
        "confusion_matrix": confusion_matrix(truth, prediction).tolist(),
    }


def main() -> None:
    df = prepare_data()

    print("=" * 78)
    print("NADRES GEOSPATIAL TRAINING")
    print("=" * 78)
    print(f"Rows      : {len(df)}")
    print(f"Diseases  : {df['disease_name'].nunique()}")
    print(f"Districts : {df['district_name'].nunique()}")
    if "month" in df.columns:
        print(f"Months    : {sorted(df['month'].dropna().unique().tolist())}")
    print(f"Positive  : {int(df['out'].sum())} ({df['out'].mean() * 100:.2f}%)")

    # Lock the final geographic test districts first.
    dev_idx, test_idx, test_seed = grouped_split(
        df, FINAL_TEST_SIZE, SEED
    )
    development = df.iloc[dev_idx].reset_index(drop=True)
    test = df.iloc[test_idx].reset_index(drop=True)

    # Repeated district-grouped validation for model selection.
    results = []
    print("\n" + "=" * 78)
    print("MODEL SELECTION: REPEATED DISTRICT-GROUPED VALIDATION")
    print("=" * 78)

    for split_no in range(SELECTION_SPLITS):
        tr_idx, val_idx, seed = grouped_split(
            development,
            VALIDATION_SIZE,
            SEED + 100 * (split_no + 1),
        )
        train_df = development.iloc[tr_idx].reset_index(drop=True)
        val_df = development.iloc[val_idx].reset_index(drop=True)

        for name, estimator in model_suite().items():
            model = make_pipeline(estimator)
            model.fit(train_df[FEATURES], train_df["out"])
            pr_auc, roc_auc = ranking(model, val_df)
            results.append((name, pr_auc, roc_auc))

    result_df = pd.DataFrame(
        results,
        columns=["model", "pr_auc", "roc_auc"],
    )
    summary = (
        result_df.groupby("model")
        .agg(
            mean_pr_auc=("pr_auc", "mean"),
            std_pr_auc=("pr_auc", "std"),
            mean_roc_auc=("roc_auc", "mean"),
            std_roc_auc=("roc_auc", "std"),
        )
        .reset_index()
        .sort_values(
            ["mean_pr_auc", "mean_roc_auc"],
            ascending=False,
        )
        .reset_index(drop=True)
    )
    print(summary.to_string(index=False, float_format=lambda x: f"{x:.4f}"))

    selected = str(summary.iloc[0]["model"])
    print(f"\nSelected classifier: {selected}")

    # Independent validation split for threshold selection.
    tr_idx, val_idx, threshold_seed = grouped_split(
        development,
        VALIDATION_SIZE,
        SEED + 9999,
    )
    train_df = development.iloc[tr_idx].reset_index(drop=True)
    val_df = development.iloc[val_idx].reset_index(drop=True)

    threshold_model = make_pipeline(model_suite()[selected])
    threshold_model.fit(train_df[FEATURES], train_df["out"])
    threshold, threshold_result = choose_threshold(
        threshold_model,
        val_df,
    )

    print("\n" + "=" * 78)
    print("OPERATING THRESHOLD")
    print("=" * 78)
    print(f"Threshold : {threshold:.6f}")
    print(f"Recall    : {threshold_result['recall']:.4f}")
    print(f"Precision : {threshold_result['precision']:.4f}")
    print(f"F1        : {threshold_result['f1']:.4f}")
    print(f"Risk cost : {threshold_result['risk_cost']:.4f}")

    # Final fit on ALL development districts. Test districts remain untouched.
    deployment_model = make_pipeline(model_suite()[selected])
    deployment_model.fit(development[FEATURES], development["out"])

    test_metrics = evaluate(
        deployment_model,
        test,
        threshold,
    )

    print("\n" + "=" * 78)
    print("FINAL HELD-OUT GEOGRAPHIC TEST")
    print("=" * 78)
    print(f"ROC-AUC   : {test_metrics['roc_auc']:.4f}")
    print(f"PR-AUC    : {test_metrics['pr_auc']:.4f}")
    print(f"Accuracy  : {test_metrics['accuracy'] * 100:.2f}%")
    print(f"Precision : {test_metrics['precision'] * 100:.2f}%")
    print(f"Recall    : {test_metrics['recall'] * 100:.2f}%")
    print(f"F1        : {test_metrics['f1']:.4f}")
    print(f"Confusion : {test_metrics['confusion_matrix']}")

    artifact = {
        "risk_model": deployment_model,
        "risk_threshold": float(threshold),
        "risk_threshold_cost": float(threshold_result["risk_cost"]),
        "features": FEATURES,
        "categorical_features": FEATURES,
        "numeric_features": [],
        "model_type": "nadres_historical_disease_district_risk",
        "classifier": selected,
        "target": "out",
        "selection_basis": {
            "method": "repeated district-grouped validation",
            "primary_metric": "mean validation PR-AUC",
            "secondary_metric": "mean validation ROC-AUC",
            "repeated_splits": SELECTION_SPLITS,
            "threshold_constraint": "validation recall >= 80%",
            "threshold_cost": "5*FN + 1*FP",
        },
        "disease_aliases": DISEASE_NORMALIZATION,
        "training_scope": {
            "rows": int(len(df)),
            "districts": sorted(df["district_name"].unique().tolist()),
            "diseases": sorted(df["disease_name"].unique().tolist()),
            "months": sorted(df["month"].dropna().unique().tolist())
            if "month" in df.columns else [],
        },
        "validation": {
            "final_test_group_seed": int(test_seed),
            "threshold_validation_group_seed": int(threshold_seed),
            "threshold_selection": threshold_result,
            "model_comparison": summary.to_dict(orient="records"),
            "final_test_metrics": test_metrics,
        },
        "runtime_note": (
            "Current main.py can use this artifact directly with normalized "
            "disease_name and district_name. This is a historical district "
            "risk prior, not a complete NADRES environmental forecast model."
        ),
    }

    joblib.dump(artifact, EXPORT_PATH)

    print("\n" + "=" * 78)
    print("DEPLOYABLE ARTIFACT EXPORTED")
    print("=" * 78)
    print(f"Path: {EXPORT_PATH}")
    print("No JSON or CSV files are created by this trainer.")


if __name__ == "__main__":
    main()
