
"""
train_geospatial.py
===================

Self-contained training script for the DEPLOYABLE NADRES geospatial component.

Current deployable model contract:
    disease_name + district_name -> outbreak-risk probability

Why the deployable model is currently historical disease × district:
- The supplied NADRES sample is a single-month sample (month=6) rather than a
  longitudinal multi-year forecasting dataset.
- The application API currently supplies disease + district, but does not
  possess the complete environmental/risk-factor vector required to reproduce
  the NADRES environmental feature pipeline at inference time.
- Environmental/risk-factor columns are therefore audited and documented, but
  are NOT silently fed into the deployed model.
- This script keeps the environmental track separate so it can be added later
  when a compatible longitudinal export + runtime feature-generation pipeline
  is available.

Important:
- This file is completely independent of eval_geo.py.
- eval_geo.py is for evaluation/printing only.
- This file creates ONLY geo_risk_model.pkl.
- No CSV or JSON reports are created.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Dict, List, Tuple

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


# ---------------------------------------------------------------------------
# PATHS / CONSTANTS
# ---------------------------------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent

DATA_CANDIDATES = [
    BASE_DIR / "NADRES v2 Sample Dataset.csv",
    BASE_DIR / "NADRES v2 Sample Dataset(1).csv",
]

DATA_PATH = next(
    (path for path in DATA_CANDIDATES if path.exists()),
    None,
)

EXPORT_PATH = BASE_DIR / "geo_risk_model.pkl"

RANDOM_STATE = 42

# Final geographic test set.
FINAL_TEST_SIZE = 0.20

# Validation portion inside development districts.
VALIDATION_SIZE = 0.25

# Repeated grouped validation used to select the classifier.
N_SELECTION_SPLITS = 7

# Do not accept a split in which the holdout has too few positive examples.
MIN_POSITIVES_PER_SPLIT = 5

# Outbreak surveillance is sensitivity-oriented.
MIN_REQUIRED_RECALL = 0.80

# False-negative cost is intentionally higher than false-positive cost.
FALSE_NEGATIVE_COST = 5.0
FALSE_POSITIVE_COST = 1.0


# ---------------------------------------------------------------------------
# DISEASE NORMALIZATION
# ---------------------------------------------------------------------------

# These are the disease labels appearing in the NADRES sample.
# Keep haemorrhagic septicaemia separate from pneumonia.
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


# ---------------------------------------------------------------------------
# COLUMNS THAT MUST NOT BE PREDICTORS
# ---------------------------------------------------------------------------

# These columns are either:
# 1. the target,
# 2. identifiers,
# 3. administrative metadata,
# 4. month information unavailable at current API inference, or
# 5. score/rating fields that can encode the target/risk construction.
#
# They are still allowed to exist in the CSV. They simply do not enter X.
EXCLUDED_COLUMNS = {
    "out",
    "rating",
    "Month_score",
    "state_id",
    "state_name",
    "district_id",
    "district_name",
    "disease_id",
    "month",
}


# ---------------------------------------------------------------------------
# ENVIRONMENTAL / RISK-FACTOR AUDIT GROUPS
# ---------------------------------------------------------------------------

# These are NOT used in the current deployable model.
# They are retained here so the training script explicitly documents what
# environmental information is present in the sample.
ENVIRONMENTAL_COLUMN_HINTS = (
    "temp",
    "humidity",
    "precip",
    "pressure",
    "soil",
    "wind",
    "cloud",
    "evi",
    "lai",
    "lst",
    "ndvi",
    "pet",
    "vapour",
    "wet",
    "rain",
    "forest",
    "ele",
    "delta",
)


# ---------------------------------------------------------------------------
# DATA LOADING / VALIDATION
# ---------------------------------------------------------------------------

def load_dataset() -> pd.DataFrame:
    """Load and validate the supplied NADRES sample."""
    if DATA_PATH is None:
        raise FileNotFoundError(
            "NADRES dataset not found. Place either\n"
            "  'NADRES v2 Sample Dataset.csv'\n"
            "or\n"
            "  'NADRES v2 Sample Dataset(1).csv'\n"
            "beside this script."
        )

    df = pd.read_csv(DATA_PATH)

    required_columns = {
        "disease_name",
        "district_name",
        "out",
    }

    missing = required_columns.difference(df.columns)

    if missing:
        raise ValueError(
            f"Dataset is missing required columns: {sorted(missing)}"
        )

    df = df.copy()

    # Normalize disease names once, before any split.
    df["disease_name"] = (
        df["disease_name"]
        .astype(str)
        .str.strip()
        .map(DISEASE_NORMALIZATION)
    )

    if df["disease_name"].isna().any():
        unmapped = (
            pd.read_csv(DATA_PATH)["disease_name"]
            .astype(str)
            .loc[df["disease_name"].isna()]
            .unique()
            .tolist()
        )
        raise ValueError(
            "Found disease labels that are not mapped in "
            f"DISEASE_NORMALIZATION: {unmapped}"
        )

    df["district_name"] = (
        df["district_name"]
        .astype(str)
        .str.strip()
    )

    df["out"] = pd.to_numeric(
        df["out"],
        errors="raise",
    ).astype(int)

    if not df["out"].isin([0, 1]).all():
        bad_values = sorted(df.loc[~df["out"].isin([0, 1]), "out"].unique())
        raise ValueError(
            f"Target 'out' must contain only 0/1. Found: {bad_values}"
        )

    if df["district_name"].eq("").any():
        raise ValueError("Empty district_name values were found.")

    return df


# ---------------------------------------------------------------------------
# DATA AUDIT
# ---------------------------------------------------------------------------

def audit_dataset(df: pd.DataFrame) -> None:
    """Print a concise audit before training."""
    print("=" * 82)
    print("NADRES DATA AUDIT")
    print("=" * 82)

    print(f"Rows                  : {len(df)}")
    print(
        "Unique districts      : "
        f"{df['district_name'].nunique()}"
    )
    print(
        "Unique diseases       : "
        f"{df['disease_name'].nunique()}"
    )
    print(
        "Positive outbreak rows: "
        f"{int(df['out'].sum())}"
    )
    print(
        "Negative rows         : "
        f"{int((df['out'] == 0).sum())}"
    )
    print(
        "Positive rate         : "
        f"{df['out'].mean() * 100:.2f}%"
    )

    if "month" in df.columns:
        months = sorted(df["month"].dropna().unique().tolist())
        print(f"Month values          : {months}")

    if "state_name" in df.columns:
        states = sorted(
            df["state_name"]
            .dropna()
            .astype(str)
            .unique()
            .tolist()
        )
        print(f"States                : {states}")

    numeric_columns = set(
        df.select_dtypes(include=[np.number]).columns
    )

    environmental_candidates = [
        column
        for column in df.columns
        if column in numeric_columns
        and column not in EXCLUDED_COLUMNS
        and any(
            hint in column.lower()
            for hint in ENVIRONMENTAL_COLUMN_HINTS
        )
    ]

    lag_candidates = [
        column
        for column in environmental_candidates
        if column.lower().endswith("_lag")
    ]

    print(
        "Numeric environmental/risk candidates: "
        f"{len(environmental_candidates)}"
    )
    print(f"Lag-style candidates  : {len(lag_candidates)}")

    # The most important diagnostic: how many records exist per
    # district-disease pair?
    pair_counts = (
        df.groupby(
            ["district_name", "disease_name"]
        )
        .size()
        .value_counts()
        .sort_index()
    )

    print("Rows per district-disease pair:")
    print(pair_counts.to_string())

    print()
    print(
        "NOTE: Environmental columns are audited but are not used by the "
        "current deployable model. The API currently supplies disease and "
        "district only."
    )


# ---------------------------------------------------------------------------
# PIPELINE
# ---------------------------------------------------------------------------

def make_pipeline(estimator) -> Pipeline:
    """
    Build the exact preprocessing + classifier pipeline.

    Using one sklearn Pipeline ensures the model sees the same preprocessing
    during training and inference.
    """
    categorical_features = [
        "disease_name",
        "district_name",
    ]

    categorical_preprocessor = Pipeline(
        steps=[
            (
                "imputer",
                SimpleImputer(
                    strategy="most_frequent"
                ),
            ),
            (
                "onehot",
                OneHotEncoder(
                    handle_unknown="ignore",
                    dtype=np.float64,
                ),
            ),
        ]
    )

    preprocessor = ColumnTransformer(
        transformers=[
            (
                "categorical",
                categorical_preprocessor,
                categorical_features,
            ),
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )

    return Pipeline(
        steps=[
            ("preprocess", preprocessor),
            ("classifier", estimator),
        ]
    )


def candidate_models() -> Dict[str, object]:
    """
    Models considered for the deployable feature contract.

    We do not assume XGBoost is best.
    """
    return {
        "Logistic Regression": LogisticRegression(
            max_iter=2000,
            class_weight="balanced",
            random_state=RANDOM_STATE,
        ),
        "Random Forest": RandomForestClassifier(
            n_estimators=500,
            max_features="sqrt",
            min_samples_leaf=3,
            class_weight="balanced_subsample",
            random_state=RANDOM_STATE,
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
            random_state=RANDOM_STATE,
            n_jobs=-1,
        ),
    }


# ---------------------------------------------------------------------------
# GROUPED SPLITTING
# ---------------------------------------------------------------------------

def grouped_split(
    df: pd.DataFrame,
    test_size: float,
    seed_start: int,
) -> Tuple[np.ndarray, np.ndarray, int]:
    """
    Make a district-grouped split.

    Entire districts stay together. This prevents a district from appearing
    simultaneously in the fitting and holdout data.
    """
    for seed in range(seed_start, seed_start + 500):
        splitter = GroupShuffleSplit(
            n_splits=1,
            test_size=test_size,
            random_state=seed,
        )

        train_idx, holdout_idx = next(
            splitter.split(
                df[["disease_name"]],
                df["out"],
                groups=df["district_name"],
            )
        )

        y_train = df.iloc[train_idx]["out"]
        y_holdout = df.iloc[holdout_idx]["out"]

        if (
            y_train.nunique() == 2
            and y_holdout.nunique() == 2
            and int(y_train.sum()) >= MIN_POSITIVES_PER_SPLIT
            and int(y_holdout.sum()) >= MIN_POSITIVES_PER_SPLIT
        ):
            return train_idx, holdout_idx, seed

    raise RuntimeError(
        "Unable to construct a district-grouped split containing both "
        "classes with the required number of positive examples."
    )


# ---------------------------------------------------------------------------
# METRICS
# ---------------------------------------------------------------------------

def ranking_metrics(
    model: Pipeline,
    X: pd.DataFrame,
    y: pd.Series,
) -> Tuple[float, float]:
    """Return PR-AUC and ROC-AUC."""
    probabilities = model.predict_proba(X)[:, 1]

    return (
        float(
            average_precision_score(
                y,
                probabilities,
            )
        ),
        float(
            roc_auc_score(
                y,
                probabilities,
            )
        ),
    )


def evaluate_at_threshold(
    model: Pipeline,
    X: pd.DataFrame,
    y: pd.Series,
    threshold: float,
) -> dict:
    """Evaluate a model using a locked threshold."""
    probabilities = model.predict_proba(X)[:, 1]
    predictions = (
        probabilities >= threshold
    ).astype(int)

    return {
        "threshold": float(threshold),
        "accuracy": float(
            accuracy_score(
                y,
                predictions,
            )
        ),
        "precision": float(
            precision_score(
                y,
                predictions,
                zero_division=0,
            )
        ),
        "recall": float(
            recall_score(
                y,
                predictions,
                zero_division=0,
            )
        ),
        "f1": float(
            f1_score(
                y,
                predictions,
                zero_division=0,
            )
        ),
        "roc_auc": float(
            roc_auc_score(
                y,
                probabilities,
            )
        ),
        "pr_auc": float(
            average_precision_score(
                y,
                probabilities,
            )
        ),
        "confusion_matrix": confusion_matrix(
            y,
            predictions,
        ).tolist(),
    }


# ---------------------------------------------------------------------------
# REPEATED MODEL SELECTION
# ---------------------------------------------------------------------------

def select_classifier(
    development_df: pd.DataFrame,
) -> Tuple[str, pd.DataFrame]:
    """
    Select the classifier using repeated district-grouped validation.

    Primary criterion:
        mean validation PR-AUC

    Secondary criterion:
        mean validation ROC-AUC

    This is deliberately independent of the final test set.
    """
    records: List[dict] = []

    print()
    print("=" * 82)
    print("REPEATED DISTRICT-GROUPED MODEL SELECTION")
    print("=" * 82)

    for split_number in range(
        N_SELECTION_SPLITS
    ):
        split_seed = (
            RANDOM_STATE
            + 100 * (split_number + 1)
        )

        train_idx, validation_idx, actual_seed = grouped_split(
            development_df,
            VALIDATION_SIZE,
            split_seed,
        )

        train_df = development_df.iloc[
            train_idx
        ].reset_index(drop=True)

        validation_df = development_df.iloc[
            validation_idx
        ].reset_index(drop=True)

        X_train = train_df[
            [
                "disease_name",
                "district_name",
            ]
        ]
        y_train = train_df["out"]

        X_validation = validation_df[
            [
                "disease_name",
                "district_name",
            ]
        ]
        y_validation = validation_df["out"]

        for name, estimator in candidate_models().items():
            model = make_pipeline(estimator)

            model.fit(
                X_train,
                y_train,
            )

            pr_auc, roc_auc = ranking_metrics(
                model,
                X_validation,
                y_validation,
            )

            records.append(
                {
                    "split": split_number + 1,
                    "seed": actual_seed,
                    "model": name,
                    "pr_auc": pr_auc,
                    "roc_auc": roc_auc,
                }
            )

    results = pd.DataFrame(records)

    summary = (
        results
        .groupby("model")
        .agg(
            PR_AUC_mean=("pr_auc", "mean"),
            PR_AUC_std=("pr_auc", "std"),
            ROC_AUC_mean=("roc_auc", "mean"),
            ROC_AUC_std=("roc_auc", "std"),
        )
        .reset_index()
        .sort_values(
            [
                "PR_AUC_mean",
                "ROC_AUC_mean",
            ],
            ascending=False,
        )
        .reset_index(drop=True)
    )

    print(
        summary.to_string(
            index=False,
            float_format=lambda value: f"{value:.4f}",
        )
    )

    winner = str(
        summary.iloc[0]["model"]
    )

    print()
    print(f"Selected classifier: {winner}")

    return winner, summary


# ---------------------------------------------------------------------------
# THRESHOLD SELECTION
# ---------------------------------------------------------------------------

def select_operating_threshold(
    model: Pipeline,
    validation_df: pd.DataFrame,
) -> Tuple[float, dict]:
    """
    Select a surveillance threshold on validation districts only.

    Constraint:
        recall >= 80%

    Objective:
        minimize 5*FN + 1*FP

    Tie-breaks:
        higher precision, then higher threshold
    """
    X_validation = validation_df[
        [
            "disease_name",
            "district_name",
        ]
    ]

    y_validation = validation_df["out"]

    probabilities = model.predict_proba(
        X_validation
    )[:, 1]

    truth = y_validation.to_numpy()

    # Use actual observed validation probability values. This avoids the old
    # issue where an arbitrary coarse grid could skip the useful threshold.
    candidates = sorted(
        set(
            [
                0.0,
                1.0,
                *probabilities.tolist(),
            ]
        )
    )

    rows = []

    for threshold in candidates:
        predictions = (
            probabilities >= threshold
        ).astype(int)

        true_positive = int(
            (
                (predictions == 1)
                & (truth == 1)
            ).sum()
        )

        false_positive = int(
            (
                (predictions == 1)
                & (truth == 0)
            ).sum()
        )

        false_negative = int(
            (
                (predictions == 0)
                & (truth == 1)
            ).sum()
        )

        precision = (
            true_positive
            / max(
                true_positive + false_positive,
                1,
            )
        )

        recall = (
            true_positive
            / max(
                true_positive + false_negative,
                1,
            )
        )

        f1 = f1_score(
            truth,
            predictions,
            zero_division=0,
        )

        risk_cost = (
            FALSE_NEGATIVE_COST * false_negative
            + FALSE_POSITIVE_COST * false_positive
        ) / max(
            len(truth),
            1,
        )

        rows.append(
            {
                "threshold": float(threshold),
                "precision": float(precision),
                "recall": float(recall),
                "f1": float(f1),
                "risk_cost": float(risk_cost),
                "false_positives": false_positive,
                "false_negatives": false_negative,
                "coverage": float(
                    predictions.mean()
                ),
            }
        )

    table = pd.DataFrame(rows)

    eligible = table[
        table["recall"]
        >= MIN_REQUIRED_RECALL
    ]

    if eligible.empty:
        raise RuntimeError(
            "No validation threshold achieved "
            f"recall >= {MIN_REQUIRED_RECALL:.0%}."
        )

    best = (
        eligible
        .sort_values(
            [
                "risk_cost",
                "precision",
                "threshold",
            ],
            ascending=[
                True,
                False,
                False,
            ],
        )
        .iloc[0]
    )

    return (
        float(best["threshold"]),
        best.to_dict(),
    )


# ---------------------------------------------------------------------------
# MAIN TRAINING WORKFLOW
# ---------------------------------------------------------------------------

def main() -> None:
    df = load_dataset()

    audit_dataset(df)

    # -----------------------------------------------------------------------
    # FINAL GEOGRAPHIC HOLDOUT
    # -----------------------------------------------------------------------
    #
    # This is locked before model selection.
    # The test districts are not used while deciding which classifier wins.
    # -----------------------------------------------------------------------

    development_idx, test_idx, test_seed = grouped_split(
        df,
        FINAL_TEST_SIZE,
        RANDOM_STATE,
    )

    development_df = df.iloc[
        development_idx
    ].reset_index(drop=True)

    test_df = df.iloc[
        test_idx
    ].reset_index(drop=True)

    print()
    print("=" * 82)
    print("LOCKED GEOGRAPHIC HOLDOUT")
    print("=" * 82)
    print(
        f"Split seed             : {test_seed}"
    )
    print(
        f"Development rows       : {len(development_df)}"
    )
    print(
        "Development districts  : "
        f"{development_df['district_name'].nunique()}"
    )
    print(
        f"Test rows              : {len(test_df)}"
    )
    print(
        "Test districts         : "
        f"{test_df['district_name'].nunique()}"
    )

    development_test_overlap = set(
        development_df["district_name"]
    ).intersection(
        set(test_df["district_name"])
    )

    if development_test_overlap:
        raise RuntimeError(
            "District leakage detected between development and test sets: "
            f"{sorted(development_test_overlap)}"
        )

    # -----------------------------------------------------------------------
    # MODEL SELECTION
    # -----------------------------------------------------------------------

    selected_classifier, model_summary = (
        select_classifier(
            development_df
        )
    )

    # -----------------------------------------------------------------------
    # SEPARATE THRESHOLD VALIDATION SPLIT
    # -----------------------------------------------------------------------

    train_idx, validation_idx, threshold_seed = grouped_split(
        development_df,
        VALIDATION_SIZE,
        RANDOM_STATE + 9999,
    )

    threshold_train_df = (
        development_df
        .iloc[train_idx]
        .reset_index(drop=True)
    )

    threshold_validation_df = (
        development_df
        .iloc[validation_idx]
        .reset_index(drop=True)
    )

    threshold_model = make_pipeline(
        candidate_models()[
            selected_classifier
        ]
    )

    threshold_model.fit(
        threshold_train_df[
            [
                "disease_name",
                "district_name",
            ]
        ],
        threshold_train_df["out"],
    )

    threshold, threshold_info = (
        select_operating_threshold(
            threshold_model,
            threshold_validation_df,
        )
    )

    print()
    print("=" * 82)
    print("OPERATING THRESHOLD")
    print("=" * 82)
    print(
        f"Validation split seed : {threshold_seed}"
    )
    print(
        f"Recall constraint     : "
        f">= {MIN_REQUIRED_RECALL:.0%}"
    )
    print(
        f"False-negative cost   : "
        f"{FALSE_NEGATIVE_COST:.1f}"
    )
    print(
        f"False-positive cost   : "
        f"{FALSE_POSITIVE_COST:.1f}"
    )
    print(
        f"Locked threshold      : "
        f"{threshold:.6f}"
    )
    print(
        f"Validation precision  : "
        f"{threshold_info['precision']:.4f}"
    )
    print(
        f"Validation recall     : "
        f"{threshold_info['recall']:.4f}"
    )
    print(
        f"Validation F1         : "
        f"{threshold_info['f1']:.4f}"
    )
    print(
        f"Validation risk cost  : "
        f"{threshold_info['risk_cost']:.4f}"
    )
    print(
        f"Validation coverage   : "
        f"{threshold_info['coverage'] * 100:.2f}%"
    )

    # -----------------------------------------------------------------------
    # FINAL DEPLOYMENT FIT
    # -----------------------------------------------------------------------
    #
    # Refit the selected classifier on ALL development districts.
    # The locked test districts remain untouched until this final evaluation.
    # -----------------------------------------------------------------------

    deployment_model = make_pipeline(
        candidate_models()[
            selected_classifier
        ]
    )

    deployment_model.fit(
        development_df[
            [
                "disease_name",
                "district_name",
            ]
        ],
        development_df["out"],
    )

    test_metrics = evaluate_at_threshold(
        deployment_model,
        test_df[
            [
                "disease_name",
                "district_name",
            ]
        ],
        test_df["out"],
        threshold,
    )

    print()
    print("=" * 82)
    print("FINAL HELD-OUT GEOGRAPHIC TEST")
    print("=" * 82)
    print(
        f"Classifier             : "
        f"{selected_classifier}"
    )
    print(
        f"Threshold              : "
        f"{test_metrics['threshold']:.6f}"
    )
    print(
        f"ROC-AUC                : "
        f"{test_metrics['roc_auc']:.4f}"
    )
    print(
        f"PR-AUC                 : "
        f"{test_metrics['pr_auc']:.4f}"
    )
    print(
        f"Accuracy               : "
        f"{test_metrics['accuracy'] * 100:.2f}%"
    )
    print(
        f"Precision              : "
        f"{test_metrics['precision'] * 100:.2f}%"
    )
    print(
        f"Recall                 : "
        f"{test_metrics['recall'] * 100:.2f}%"
    )
    print(
        f"F1                     : "
        f"{test_metrics['f1']:.4f}"
    )
    print(
        "Confusion matrix       : "
        f"{test_metrics['confusion_matrix']}"
    )

    # -----------------------------------------------------------------------
    # BUILD DEPLOYMENT ARTIFACT
    # -----------------------------------------------------------------------

    artifact = {
        # Actual fitted sklearn Pipeline.
        "risk_model": deployment_model,

        # Exact threshold chosen using validation districts.
        "risk_threshold": float(threshold),

        # Threshold-selection cost, useful for auditing.
        "risk_threshold_cost": float(
            threshold_info["risk_cost"]
        ),

        # EXACT runtime schema expected by main.py.
        "features": [
            "disease_name",
            "district_name",
        ],
        "categorical_features": [
            "disease_name",
            "district_name",
        ],
        "numeric_features": [],

        "model_type": (
            "nadres_historical_disease_district_risk"
        ),

        "classifier": selected_classifier,

        "target": "out",

        # Backend uses this mapping when translating disease names.
        "disease_aliases": DISEASE_NORMALIZATION,

        "selection_basis": {
            "primary": (
                "mean validation PR-AUC across "
                "repeated district-grouped splits"
            ),
            "secondary": (
                "mean validation ROC-AUC"
            ),
            "selection_splits": N_SELECTION_SPLITS,
            "minimum_validation_recall": (
                MIN_REQUIRED_RECALL
            ),
            "threshold_objective": (
                "minimum 5*FN + 1*FP validation risk cost"
            ),
        },

        "training_scope": {
            "rows": int(len(df)),
            "districts": sorted(
                df["district_name"]
                .unique()
                .tolist()
            ),
            "diseases": sorted(
                df["disease_name"]
                .unique()
                .tolist()
            ),
            "months": sorted(
                df["month"]
                .dropna()
                .unique()
                .tolist()
            )
            if "month" in df.columns
            else [],
            "states": sorted(
                df["state_name"]
                .dropna()
                .astype(str)
                .unique()
                .tolist()
            )
            if "state_name" in df.columns
            else [],
        },

        "validation": {
            "final_test_group_split_seed": int(
                test_seed
            ),
            "threshold_validation_group_split_seed": int(
                threshold_seed
            ),
            "threshold_selection": {
                "threshold": float(threshold),
                "precision": float(
                    threshold_info["precision"]
                ),
                "recall": float(
                    threshold_info["recall"]
                ),
                "f1": float(
                    threshold_info["f1"]
                ),
                "risk_cost": float(
                    threshold_info["risk_cost"]
                ),
                "false_positives": int(
                    threshold_info["false_positives"]
                ),
                "false_negatives": int(
                    threshold_info["false_negatives"]
                ),
                "coverage": float(
                    threshold_info["coverage"]
                ),
            },
            "model_comparison": (
                model_summary.to_dict(
                    orient="records"
                )
            ),
            "final_test_metrics": test_metrics,
        },

        "excluded_columns": sorted(
            EXCLUDED_COLUMNS
        ),

        "environment_status": {
            "used_in_model": False,
            "reason": (
                "The current API does not supply the full environmental "
                "NADRES feature vector and the supplied sample is a "
                "single-month sample. Environmental variables are retained "
                "as a future extension rather than being used with an "
                "unverified inference transformation."
            ),
        },

        "runtime_note": (
            "This artifact is directly compatible with the current "
            "/outbreak-risk endpoint. The complete ML input is normalized "
            "disease_name + district_name. It is a historical NADRES "
            "disease-district risk prior, not a complete environmental "
            "forecasting implementation."
        ),
    }

    joblib.dump(
        artifact,
        EXPORT_PATH,
    )

    # -----------------------------------------------------------------------
    # FINAL ARTIFACT SANITY CHECK
    # -----------------------------------------------------------------------

    if not EXPORT_PATH.exists():
        raise RuntimeError(
            "Model export failed: geo_risk_model.pkl was not created."
        )

    reloaded = joblib.load(
        EXPORT_PATH
    )

    if "risk_model" not in reloaded:
        raise RuntimeError(
            "Exported artifact is missing risk_model."
        )

    if reloaded.get("features") != [
        "disease_name",
        "district_name",
    ]:
        raise RuntimeError(
            "Exported artifact has an unexpected runtime feature schema."
        )

    # Confirm predict_proba works after serialization.
    probe = pd.DataFrame(
        [
            {
                "disease_name": (
                    df.iloc[0]["disease_name"]
                ),
                "district_name": (
                    df.iloc[0]["district_name"]
                ),
            }
        ]
    )

    _ = reloaded["risk_model"].predict_proba(probe)

    print()
    print("=" * 82)
    print("DEPLOYMENT ARTIFACT")
    print("=" * 82)
    print(
        f"Path                   : "
        f"{EXPORT_PATH}"
    )
    print(
        f"Runtime features       : "
        f"{reloaded['features']}"
    )
    print(
        f"Classifier              : "
        f"{reloaded['classifier']}"
    )
    print(
        f"Locked threshold       : "
        f"{reloaded['risk_threshold']:.6f}"
    )
    print(
        "Serialization check    : PASS"
    )
    print(
        "predict_proba check    : PASS"
    )
    print(
        "Created outputs        : geo_risk_model.pkl only"
    )


if __name__ == "__main__":
    main()
