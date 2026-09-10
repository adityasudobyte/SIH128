"""
Clinical livestock disease classifier trainer.

Important:
- The source Kaggle dataset is synthetic/limited and is NOT treated as real-world
  clinical validation data.
- Clinical anchor augmentation is applied to TRAINING DATA ONLY.
- Validation is used for probability calibration and operating-threshold selection.
- TEST DATA remains completely untouched until final evaluation.
- The saved artifact contains the model, feature order, threshold, and metadata.
- The deployed clinical model is FER-only for temperature: the frontend supplies
  fever as a boolean and no numeric temperature is required.
"""

import os
import time
import joblib
import numpy as np
import pandas as pd

from sklearn.ensemble import RandomForestClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import (
    accuracy_score,
    balanced_accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    roc_auc_score,
    log_loss,
    brier_score_loss,
    confusion_matrix,
    classification_report,
)
from sklearn.model_selection import train_test_split


# ============================================================
# CONFIGURATION
# ============================================================

SEED = 42
TRAIN_SIZE = 0.60
VALIDATION_SIZE = 0.20
TEST_SIZE = 0.20

# Synthetic/domain-informed augmentation:
# It is intentionally applied only to training rows.
ANCHOR_FRACTION = 0.85
AUGMENT_MISSING_RATE = 0.15

# Operational gate:
# A prediction below the selected threshold becomes "unknown" in main.py.
# Costs are deliberately explicit rather than hiding the assumption.
FALSE_POSITIVE_COST = 20.0
MANUAL_REVIEW_COST = 1.0

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "animal_disease_dataset.csv")
EXPORT_PATH = os.path.join(BASE_DIR, "live_models_calibrated.pkl")


# ============================================================
# DISPLAY HELPERS
# ============================================================

def print_section(title: str) -> None:
    print("\n" + "=" * 72)
    print(title)
    print("=" * 72)


def print_table(title: str, frame: pd.DataFrame) -> None:
    print(f"\n{title}")
    print("-" * len(title))
    if frame.empty:
        print("(no rows)")
        return
    print(frame.to_string(index=False))


# ============================================================
# FEATURE EXTRACTION
# ============================================================

# IMPORTANT:
# The frontend does NOT collect a numeric temperature. It only asks the user
# whether fever is present. Therefore raw temperature is deliberately NOT a
# model feature.
#
# The training CSV contains a Temperature column, so map_symptoms() uses that
# source value only to derive the binary "fever" feature. The numeric
# temperature itself is discarded before training, validation, export and
# inference.
FEATURE_COLUMNS = [
    "fever",
    "mouth_blisters",
    "hoof_blisters",
    "lameness",
    "salivation",
    "skin_nodules",
    "swelling",
    "nasal_discharge",
    "eye_discharge",
    "diarrhea",
    "coughing",
    "breathing_issues",
    "reduced_feed",
    "lethargy",
    "milk_drop",
    "species_buffalo",
    "species_cow",
    "species_goat",
    "species_sheep",
]

DISEASE_MAP = {
    "foot and mouth": "foot_and_mouth",
    "lumpy virus": "lumpy_virus",
    "anthrax": "anthrax",
    "blackleg": "blackleg",
    "pneumonia": "pneumonia",
}

EXPECTED_SPECIES = ["buffalo", "cow", "goat", "sheep"]


def map_symptoms(row: pd.Series) -> pd.Series:
    """
    Convert the source symptom strings into the exact structured features
    expected by the deployed frontend/API.

    The frontend supplies fever as a boolean, not a numeric temperature.
    Because the training CSV contains Temperature, we use Temperature > 101.5 F
    only as a deterministic proxy for the training-time fever feature. The raw
    Temperature value is intentionally NOT returned as a model feature.

    This is intentionally deterministic. It does not use the disease label.
    """
    symptoms = " ".join(
        str(row.get(col, "")).strip().lower()
        for col in ["Symptom 1", "Symptom 2", "Symptom 3"]
    )
    # Training-only source value. It is converted into the SAME binary
    # concept exposed by the frontend ("fever: yes/no").
    temp = float(row["Temperature"])

    has_fever_symptoms = (
        "chill" in symptoms
        or "sweat" in symptoms
        or "fever" in symptoms
    )

    has_high_temp = temp > 101.5

    return pd.Series(
        {
            "fever": int(has_fever_symptoms or has_high_temp),
            "mouth_blisters": int(
                any(term in symptoms for term in ["mouth", "tongue", "gum"])
            ),
            "hoof_blisters": int(
                any(term in symptoms for term in ["hoof", "hooves"])
            ),
            "lameness": int(
                any(term in symptoms for term in ["lame", "walking"])
            ),
            "salivation": int(
                any(term in symptoms for term in ["saliva", "drool"])
            ),
            "skin_nodules": int(
                any(term in symptoms for term in ["lump", "nodule"])
            ),
            "swelling": int(
                any(term in symptoms for term in ["swell", "edema"])
            ),
            "nasal_discharge": int(
                any(term in symptoms for term in ["nasal", "nose"])
            ),
            "eye_discharge": int(
                any(term in symptoms for term in ["eye", "tear"])
            ),
            "diarrhea": int(
                any(term in symptoms for term in ["diarrhea", "loose"])
            ),
            "coughing": int("cough" in symptoms),
            "breathing_issues": int(
                any(term in symptoms for term in ["breath", "chest", "crackling"])
            ),
            "reduced_feed": int(
                any(term in symptoms for term in ["appetite", "feed"])
            ),
            "lethargy": int(
                any(term in symptoms for term in ["depression", "fatigue", "dull"])
            ),
            "milk_drop": int(
                any(term in symptoms for term in ["milk", "yield"])
            ),
        }
    )


def build_features(df: pd.DataFrame) -> pd.DataFrame:
    symptoms = df.apply(map_symptoms, axis=1)

    species = (
        df["Animal"]
        .astype(str)
        .str.strip()
        .str.lower()
        .rename("species")
    )

    species_dummies = pd.get_dummies(species, prefix="species", dtype=int)

    for animal in EXPECTED_SPECIES:
        column = f"species_{animal}"
        if column not in species_dummies.columns:
            species_dummies[column] = 0

    species_dummies = species_dummies[
        [f"species_{animal}" for animal in EXPECTED_SPECIES]
    ]

    X = pd.concat([symptoms, species_dummies], axis=1)
    return X[FEATURE_COLUMNS].astype(float)


# ============================================================
# TRAINING-ONLY DOMAIN AUGMENTATION
# ============================================================

def apply_clinical_anchor_augmentation(
    X_train: pd.DataFrame,
    y_train: pd.Series,
    fraction: float = ANCHOR_FRACTION,
    missing_rate: float = AUGMENT_MISSING_RATE,
    seed: int = SEED,
) -> tuple[pd.DataFrame, pd.Series, dict]:
    """
    Add domain-informed synthetic training examples.

    Crucially:
    - Original training examples are preserved.
    - Only a copy of selected TRAINING rows is edited.
    - Validation and test rows are never touched.
    """
    rng = np.random.default_rng(seed)

    selected = rng.random(len(X_train)) < fraction
    X_anchor = X_train.loc[selected].copy()
    y_anchor = y_train.loc[selected].copy()

    # The source dataset has weak/noisy clinical co-occurrence.
    # These anchors encode broad textbook-like patterns for training only.
    X_anchor["reduced_feed"] = 1
    X_anchor["lethargy"] = 1
    X_anchor["milk_drop"] = 1

    masks = {
        "anthrax": y_anchor.eq("anthrax"),
        "blackleg": y_anchor.eq("blackleg"),
        "lumpy_virus": y_anchor.eq("lumpy_virus"),
        "foot_and_mouth": y_anchor.eq("foot_and_mouth"),
        "pneumonia": y_anchor.eq("pneumonia"),
    }

    X_anchor.loc[
        masks["anthrax"], ["fever", "swelling", "breathing_issues"]
    ] = 1
    X_anchor.loc[
        masks["anthrax"],
        ["lameness", "mouth_blisters", "hoof_blisters", "skin_nodules"],
    ] = 0

    X_anchor.loc[
        masks["blackleg"], ["fever", "lameness", "swelling"]
    ] = 1
    X_anchor.loc[
        masks["blackleg"],
        ["breathing_issues", "mouth_blisters", "hoof_blisters", "skin_nodules"],
    ] = 0

    X_anchor.loc[
        masks["lumpy_virus"],
        ["fever", "skin_nodules", "swelling", "nasal_discharge", "eye_discharge"],
    ] = 1
    X_anchor.loc[
        masks["lumpy_virus"],
        ["breathing_issues", "mouth_blisters", "hoof_blisters"],
    ] = 0

    X_anchor.loc[
        masks["foot_and_mouth"],
        ["fever", "mouth_blisters", "hoof_blisters", "lameness", "salivation"],
    ] = 1
    X_anchor.loc[
        masks["foot_and_mouth"], ["skin_nodules", "swelling"]
    ] = 0

    X_anchor.loc[
        masks["pneumonia"],
        ["fever", "coughing", "breathing_issues", "nasal_discharge"],
    ] = 1
    X_anchor.loc[
        masks["pneumonia"], ["skin_nodules", "swelling", "lameness"]
    ] = 0

    # Simulate incomplete user reporting ONLY inside the synthetic
    # augmentation. Original training observations remain unchanged.
    safe_to_drop = [
        "reduced_feed",
        "lethargy",
        "milk_drop",
        "salivation",
        "eye_discharge",
        "nasal_discharge",
        "diarrhea",
        "fever",
    ]

    if len(X_anchor) > 0:
        for column in safe_to_drop:
            flip_mask = (X_anchor[column] == 1) & (
                rng.random(len(X_anchor)) < missing_rate
            )
            X_anchor.loc[flip_mask, column] = 0

    X_out = pd.concat([X_train, X_anchor], axis=0, ignore_index=True)
    y_out = pd.concat([y_train, y_anchor], axis=0, ignore_index=True)

    info = {
        "original_training_rows": len(X_train),
        "augmented_rows_added": len(X_anchor),
        "final_training_rows": len(X_out),
        "anchor_fraction": fraction,
        "synthetic_missing_rate": missing_rate,
    }

    return X_out, y_out, info


# ============================================================
# CALIBRATION
# ============================================================

def calibrate_prefit_classifier(
    base_classifier,
    X_val: pd.DataFrame,
    y_val: pd.Series,
):
    """
    Compatibility wrapper for sklearn versions where prefit calibration
    is represented through FrozenEstimator.
    """
    try:
        from sklearn.frozen import FrozenEstimator

        calibrator = CalibratedClassifierCV(
            estimator=FrozenEstimator(base_classifier),
            method="sigmoid",
        )
    except ImportError:
        calibrator = CalibratedClassifierCV(
            estimator=base_classifier,
            method="sigmoid",
            cv="prefit",
        )

    calibrator.fit(X_val, y_val)
    return calibrator


# ============================================================
# THRESHOLD SELECTION
# ============================================================

def threshold_sweep(
    model,
    X_eval: pd.DataFrame,
    y_true: pd.Series,
) -> pd.DataFrame:
    probabilities = model.predict_proba(X_eval)
    max_confidence = probabilities.max(axis=1)
    predictions = model.classes_[probabilities.argmax(axis=1)]

    rows = []

    for threshold in np.arange(0.50, 0.991, 0.01):
        passed = max_confidence >= threshold
        review_count = int((~passed).sum())

        if passed.any():
            accepted_correct = predictions[passed] == y_true.to_numpy()[passed]
            accepted_total = int(passed.sum())
            false_positives = int((~accepted_correct).sum())
            accepted_accuracy = float(accepted_correct.mean() * 100)
        else:
            accepted_total = 0
            false_positives = 0
            accepted_accuracy = 100.0

        coverage = float(passed.mean() * 100)
        risk_cost = (
            false_positives * FALSE_POSITIVE_COST
            + review_count * MANUAL_REVIEW_COST
        ) / len(y_true)

        rows.append(
            {
                "Threshold": round(float(threshold), 2),
                "Coverage (%)": round(coverage, 1),
                "Accepted cases": accepted_total,
                "Accepted accuracy (%)": round(accepted_accuracy, 2),
                "False positives": false_positives,
                "Manual reviews": review_count,
                "Risk cost": round(float(risk_cost), 4),
            }
        )

    return pd.DataFrame(rows)


# ============================================================
# FINAL EVALUATION
# ============================================================

def evaluate_final_model(
    model,
    X_test: pd.DataFrame,
    y_test: pd.Series,
    threshold: float,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    probabilities = model.predict_proba(X_test)
    predictions = model.classes_[probabilities.argmax(axis=1)]
    max_confidence = probabilities.max(axis=1)

    accepted = max_confidence >= threshold
    gated_predictions = predictions[accepted]
    gated_truth = y_test.to_numpy()[accepted]

    metrics = {
        "Test rows": len(y_test),
        "Accepted rows": int(accepted.sum()),
        "Manual review rows": int((~accepted).sum()),
        "Coverage (%)": round(float(accepted.mean() * 100), 2),
        "Accuracy (%)": round(float(accuracy_score(y_test, predictions) * 100), 2),
        "Balanced accuracy (%)": round(
            float(balanced_accuracy_score(y_test, predictions) * 100), 2
        ),
        "Macro precision": round(
            float(
                precision_score(
                    y_test,
                    predictions,
                    average="macro",
                    zero_division=0,
                )
            ),
            4,
        ),
        "Macro recall": round(
            float(
                recall_score(
                    y_test,
                    predictions,
                    average="macro",
                    zero_division=0,
                )
            ),
            4,
        ),
        "Macro F1": round(
            float(
                f1_score(
                    y_test,
                    predictions,
                    average="macro",
                    zero_division=0,
                )
            ),
            4,
        ),
        "Log loss": round(float(log_loss(y_test, probabilities, labels=model.classes_)), 4),
    }

    if len(model.classes_) == 2:
        metrics["ROC-AUC"] = round(
            float(roc_auc_score(y_test, probabilities[:, 1])), 4
        )

    if accepted.any():
        metrics["Gated accuracy (%)"] = round(
            float(accuracy_score(gated_truth, gated_predictions) * 100), 2
        )
        metrics["Gated macro F1"] = round(
            float(
                f1_score(
                    gated_truth,
                    gated_predictions,
                    average="macro",
                    zero_division=0,
                )
            ),
            4,
        )
    else:
        metrics["Gated accuracy (%)"] = 0.0
        metrics["Gated macro F1"] = 0.0

    metric_table = pd.DataFrame(
        [{"Metric": key, "Value": value} for key, value in metrics.items()]
    )

    labels = list(model.classes_)
    matrix = confusion_matrix(y_test, predictions, labels=labels)
    confusion_table = pd.DataFrame(
        matrix,
        index=[f"Actual: {label}" for label in labels],
        columns=[f"Predicted: {label}" for label in labels],
    )

    return metric_table, confusion_table


# ============================================================
# MAIN TRAINING PROCEDURE
# ============================================================

def main() -> None:
    np.random.seed(SEED)

    print_section("CLINICAL LIVESTOCK DISEASE MODEL TRAINING")

    print(f"Loading dataset: {DATA_PATH}")
    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(
            f"Dataset not found: {DATA_PATH}\n"
            "Place animal_disease_dataset.csv beside this script."
        )

    df = pd.read_csv(DATA_PATH)

    required_columns = [
        "Animal",
        "Temperature",
        "Symptom 1",
        "Symptom 2",
        "Symptom 3",
        "Disease",
    ]
    missing = [column for column in required_columns if column not in df.columns]
    if missing:
        raise ValueError(f"Dataset is missing required columns: {missing}")

    df["disease_normalized"] = (
        df["Disease"].astype(str).str.strip().str.lower()
    )
    df["disease"] = df["disease_normalized"].map(DISEASE_MAP)

    unknown_labels = df.loc[df["disease"].isna(), "Disease"].unique()
    if len(unknown_labels):
        raise ValueError(
            f"Unexpected disease labels found: {list(unknown_labels)}"
        )

    X = build_features(df)
    y = df["disease"]

    print_table(
        "DATASET SUMMARY",
        pd.DataFrame(
            {
                "Item": [
                    "Rows",
                    "Features",
                    "Disease classes",
                    "Species",
                    "Temperature min (°F)",
                    "Temperature max (°F)",
                ],
                "Value": [
                    len(df),
                    len(FEATURE_COLUMNS),
                    y.nunique(),
                    df["Animal"].nunique(),
                    round(float(df["Temperature"].min()), 2),
                    round(float(df["Temperature"].max()), 2),
                ],
            }
        ),
    )

    disease_counts = (
        y.value_counts()
        .rename_axis("Disease")
        .reset_index(name="Rows")
    )
    disease_counts["Share (%)"] = (
        disease_counts["Rows"] / len(df) * 100
    ).round(2)

    print_table("DISEASE DISTRIBUTION", disease_counts)

    # --------------------------------------------------------
    # Split FIRST. Nothing below this line modifies validation
    # or test observations.
    # --------------------------------------------------------

    X_train, X_temp, y_train, y_temp = train_test_split(
        X,
        y,
        test_size=(VALIDATION_SIZE + TEST_SIZE),
        stratify=y,
        random_state=SEED,
    )

    X_val, X_test, y_val, y_test = train_test_split(
        X_temp,
        y_temp,
        test_size=TEST_SIZE / (VALIDATION_SIZE + TEST_SIZE),
        stratify=y_temp,
        random_state=SEED,
    )

    split_table = pd.DataFrame(
        {
            "Split": ["Train", "Validation", "Test"],
            "Rows": [len(X_train), len(X_val), len(X_test)],
            "Share (%)": [
                round(len(X_train) / len(X) * 100, 2),
                round(len(X_val) / len(X) * 100, 2),
                round(len(X_test) / len(X) * 100, 2),
            ],
        }
    )

    print_table("DATA SPLIT", split_table)

    print_table(
        "DEPLOYED FEATURE CONTRACT",
        pd.DataFrame(
            {
                "Item": [
                    "Model features",
                    "Feature count",
                    "Numeric temperature at inference",
                    "Frontend fever input",
                ],
                "Value": [
                    ", ".join(FEATURE_COLUMNS),
                    len(FEATURE_COLUMNS),
                    "NOT USED",
                    "Boolean yes/no",
                ],
            }
        ),
    )

    # --------------------------------------------------------
    # Training-only augmentation
    # --------------------------------------------------------

    X_train_final, y_train_final, augmentation_info = (
        apply_clinical_anchor_augmentation(
            X_train,
            y_train,
            fraction=ANCHOR_FRACTION,
            missing_rate=AUGMENT_MISSING_RATE,
            seed=SEED,
        )
    )

    print_table(
        "TRAINING AUGMENTATION",
        pd.DataFrame(
            {
                "Item": [
                    "Original training rows",
                    "Synthetic anchor rows added",
                    "Final training rows",
                    "Anchor fraction",
                    "Synthetic missing-symptom rate",
                ],
                "Value": [
                    augmentation_info["original_training_rows"],
                    augmentation_info["augmented_rows_added"],
                    augmentation_info["final_training_rows"],
                    f"{augmentation_info['anchor_fraction'] * 100:.0f}%",
                    f"{augmentation_info['synthetic_missing_rate'] * 100:.0f}%",
                ],
            }
        ),
    )

    # --------------------------------------------------------
    # Base model
    # --------------------------------------------------------

    base_clf = RandomForestClassifier(
        n_estimators=300,
        class_weight="balanced_subsample",
        max_depth=12,
        min_samples_leaf=2,
        max_features="sqrt",
        random_state=SEED,
        n_jobs=-1,
    )

    print("\nTraining Random Forest...")
    start = time.perf_counter()
    base_clf.fit(X_train_final, y_train_final)
    training_seconds = time.perf_counter() - start

    # --------------------------------------------------------
    # Calibration on VALIDATION ONLY
    # --------------------------------------------------------

    print("Calibrating probabilities on validation set...")
    calibrated_clf = calibrate_prefit_classifier(
        base_clf,
        X_val,
        y_val,
    )

    # --------------------------------------------------------
    # Threshold selection on VALIDATION ONLY
    # --------------------------------------------------------

    validation_sweep = threshold_sweep(
        calibrated_clf,
        X_val,
        y_val,
    )

    best_row = validation_sweep.loc[
        validation_sweep["Risk cost"].idxmin()
    ]

    optimal_threshold = float(best_row["Threshold"])

    print_table(
        "VALIDATION THRESHOLD ANALYSIS — BEST REGION",
        validation_sweep.iloc[
            max(0, int(best_row.name) - 3):
            min(len(validation_sweep), int(best_row.name) + 4)
        ],
    )

    print(
        f"\nSelected operating threshold: {optimal_threshold:.2f} "
        f"(validation risk cost: {best_row['Risk cost']:.4f})"
    )

    # --------------------------------------------------------
    # FINAL TEST — untouched until now
    # --------------------------------------------------------

    print("\nEvaluating on untouched test set...")
    final_metrics, confusion = evaluate_final_model(
        calibrated_clf,
        X_test,
        y_test,
        optimal_threshold,
    )

    print_table("FINAL TEST METRICS", final_metrics)
    print_table(
        "CONFUSION MATRIX — UNTOUCHED TEST SET",
        confusion.reset_index(names="Actual / Predicted"),
    )

    # Per-class report
    test_probabilities = calibrated_clf.predict_proba(X_test)
    test_predictions = calibrated_clf.classes_[test_probabilities.argmax(axis=1)]

    report_dict = classification_report(
        y_test,
        test_predictions,
        output_dict=True,
        zero_division=0,
    )

    per_class_rows = []
    for label, values in report_dict.items():
        if isinstance(values, dict):
            per_class_rows.append(
                {
                    "Class": label,
                    "Precision": round(values["precision"], 4),
                    "Recall": round(values["recall"], 4),
                    "F1": round(values["f1-score"], 4),
                    "Support": int(values["support"]),
                }
            )

    print_table(
        "PER-CLASS TEST PERFORMANCE",
        pd.DataFrame(per_class_rows),
    )

    # --------------------------------------------------------
    # Feature importance
    # --------------------------------------------------------

    importance = pd.DataFrame(
        {
            "Feature": FEATURE_COLUMNS,
            "Importance": base_clf.feature_importances_,
        }
    ).sort_values("Importance", ascending=False)

    importance["Importance (%)"] = (
        importance["Importance"] * 100
    ).round(2)

    print_table(
        "TOP FEATURE IMPORTANCE",
        importance[["Feature", "Importance (%)"]].head(10),
    )

    # --------------------------------------------------------
    # Save complete inference artifact
    # --------------------------------------------------------

    model_artifact = {
        "disease_model": calibrated_clf,
        "disease_features": FEATURE_COLUMNS,
        "optimal_confidence_threshold": optimal_threshold,
        "model_type": "RandomForest + Platt sigmoid calibration",
        "model_version": "clinical_v3_frontend_fever_only",
        "frontend_contract": {
            "numeric_temperature_input": False,
            "fever_input": "boolean",
            "model_feature_count": len(FEATURE_COLUMNS),
            "raw_temperature_used_at_inference": False,
        },
        "source_dataset": "animal_disease_dataset.csv",
        "data_note": (
            "Synthetic Kaggle dataset. Temperature exists in the source CSV, "
            "but is used only to derive the binary training-time fever flag; "
            "raw temperature is not a deployed feature. Clinical anchor "
            "augmentation is training-only and does not constitute real-world "
            "validation."
        ),
        "augmentation": augmentation_info,
        "threshold_selection": {
            "method": "validation risk-cost minimization",
            "false_positive_cost": FALSE_POSITIVE_COST,
            "manual_review_cost": MANUAL_REVIEW_COST,
        },
        "training_seconds": round(training_seconds, 3),
    }

    joblib.dump(model_artifact, EXPORT_PATH)

    print_section("MODEL EXPORT")
    print(f"Exported: {EXPORT_PATH}")
    print(f"Threshold saved with artifact: {optimal_threshold:.2f}")
    print("Validation/test leakage controls: ENABLED")
    print("Training-only clinical augmentation: ENABLED")
    print("Untouched final test evaluation: ENABLED")


if __name__ == "__main__":
    main()
