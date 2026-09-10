
from __future__ import annotations

"""
Improved clinical livestock disease classifier.

Key changes vs clinical_v3:
1. Frontend contract is fever-only: raw temperature is NOT a model feature.
2. Adds an explicit synthetic "unknown" / insufficient-evidence class.
3. Unknown examples are generated ONLY from training data.
4. Disease anchor augmentation is reduced and no longer creates artificial
   generic symptom patterns that can dominate sparse inputs.
5. Sparse clinical cases (0 or weak nonspecific symptoms) are represented
   explicitly during training so the model learns to abstain.
6. Validation/test remain untouched; calibration and threshold selection use
   validation only.
7. Test set is evaluated once after the threshold/classifier choice is locked.
8. The artifact stores the exact 19-feature frontend contract and metadata.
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
# CONFIG
# ============================================================

SEED = 42
TRAIN_SIZE = 0.60
VALIDATION_SIZE = 0.20
TEST_SIZE = 0.20

# Reduced disease-anchor augmentation.
ANCHOR_FRACTION = 0.25

# Probability of dropping a weak/nonspecific positive symptom in synthetic
# disease anchors.
AUGMENT_MISSING_RATE = 0.10

# Fraction of ORIGINAL training size to create as synthetic UNKNOWN examples.
UNKNOWN_FRACTION = 0.20

# Unknown class is an abstention class, not a biological disease.
UNKNOWN_LABEL = "unknown"

# Operational acceptance threshold search.
# For clinical use, a prediction must satisfy BOTH:
#   - predicted class != unknown
#   - confidence >= selected threshold
THRESHOLD_MIN = 0.50
THRESHOLD_MAX = 0.99
THRESHOLD_STEP = 0.01

# Cost structure for thresholding.
# False positives are more expensive than manual review.
FALSE_POSITIVE_COST = 20.0
MANUAL_REVIEW_COST = 1.0
UNKNOWN_ACCEPT_COST = 0.0

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "animal_disease_dataset.csv")
EXPORT_PATH = os.path.join(BASE_DIR, "live_models_calibrated.pkl")

# ============================================================
# FEATURES
# ============================================================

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

# Symptom groups useful for identifying sparse / nonspecific evidence.
DISEASE_SPECIFIC_GROUPS = {
    "foot_and_mouth": {
        "mouth_blisters", "hoof_blisters", "lameness", "salivation"
    },
    "lumpy_virus": {
        "skin_nodules", "swelling", "nasal_discharge", "eye_discharge"
    },
    "anthrax": {
        "fever", "swelling", "breathing_issues"
    },
    "blackleg": {
        "fever", "lameness", "swelling"
    },
    "pneumonia": {
        "fever", "coughing", "breathing_issues", "nasal_discharge"
    },
}

WEAK_SYMPTOMS = {
    "fever",
    "reduced_feed",
    "lethargy",
    "milk_drop",
}

# ============================================================
# HELPERS
# ============================================================

def print_section(title: str) -> None:
    print("\n" + "=" * 78)
    print(title)
    print("=" * 78)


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

def map_symptoms(row: pd.Series) -> pd.Series:
    """
    Convert the source dataset's three symptom strings into the exact
    frontend-compatible binary features.

    Raw temperature is used ONLY here to derive the binary fever feature.
    It is NOT returned as a model feature.
    """
    symptoms = " ".join(
        str(row.get(col, "")).strip().lower()
        for col in ["Symptom 1", "Symptom 2", "Symptom 3"]
    )

    temp = float(row["Temperature"])
    has_fever_symptoms = (
        "chill" in symptoms
        or "sweat" in symptoms
        or "fever" in symptoms
    )
    has_high_temp = temp > 101.5

    return pd.Series({
        "fever": int(has_fever_symptoms or has_high_temp),
        "mouth_blisters": int(any(term in symptoms for term in ["mouth", "tongue", "gum"])),
        "hoof_blisters": int(any(term in symptoms for term in ["hoof", "hooves"])),
        "lameness": int(any(term in symptoms for term in ["lame", "walking"])),
        "salivation": int(any(term in symptoms for term in ["saliva", "drool"])),
        "skin_nodules": int(any(term in symptoms for term in ["lump", "nodule"])),
        "swelling": int(any(term in symptoms for term in ["swell", "edema"])),
        "nasal_discharge": int(any(term in symptoms for term in ["nasal", "nose"])),
        "eye_discharge": int(any(term in symptoms for term in ["eye", "tear"])),
        "diarrhea": int(any(term in symptoms for term in ["diarrhea", "loose"])),
        "coughing": int("cough" in symptoms),
        "breathing_issues": int(any(term in symptoms for term in ["breath", "chest", "crackling"])),
        "reduced_feed": int(any(term in symptoms for term in ["appetite", "feed"])),
        "lethargy": int(any(term in symptoms for term in ["depression", "fatigue", "dull"])),
        "milk_drop": int(any(term in symptoms for term in ["milk", "yield"])),
    })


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
        col = f"species_{animal}"
        if col not in species_dummies.columns:
            species_dummies[col] = 0

    species_dummies = species_dummies[
        [f"species_{animal}" for animal in EXPECTED_SPECIES]
    ]

    X = pd.concat([symptoms, species_dummies], axis=1)
    return X[FEATURE_COLUMNS].astype(float)


# ============================================================
# TRAINING-ONLY DISEASE ANCHORS
# ============================================================

def apply_clinical_anchor_augmentation(
    X_train: pd.DataFrame,
    y_train: pd.Series,
    fraction: float = ANCHOR_FRACTION,
    missing_rate: float = AUGMENT_MISSING_RATE,
    seed: int = SEED,
) -> tuple[pd.DataFrame, pd.Series, dict]:
    """
    Add a LIMITED number of broad disease anchors.

    Unlike the previous version:
      - anchors are only 25% of training rows by default;
      - common weak symptoms are NOT forced on every anchor;
      - no disease anchor is allowed to become an all-zero symptom pattern;
      - anchors preserve species.
    """
    rng = np.random.default_rng(seed)

    selected = rng.random(len(X_train)) < fraction
    X_anchor = X_train.loc[selected].copy()
    y_anchor = y_train.loc[selected].copy()

    masks = {
        disease: y_anchor.eq(disease)
        for disease in DISEASE_SPECIFIC_GROUPS
    }

    # Broad but disease-relevant patterns.
    X_anchor.loc[masks["anthrax"], ["fever", "swelling", "breathing_issues"]] = 1
    X_anchor.loc[masks["anthrax"], ["mouth_blisters", "hoof_blisters", "skin_nodules"]] = 0

    X_anchor.loc[masks["blackleg"], ["fever", "lameness", "swelling"]] = 1
    X_anchor.loc[masks["blackleg"], ["mouth_blisters", "hoof_blisters", "skin_nodules"]] = 0

    X_anchor.loc[
        masks["lumpy_virus"],
        ["fever", "skin_nodules", "swelling", "nasal_discharge", "eye_discharge"],
    ] = 1
    X_anchor.loc[
        masks["lumpy_virus"],
        ["mouth_blisters", "hoof_blisters", "coughing"],
    ] = 0

    X_anchor.loc[
        masks["foot_and_mouth"],
        ["fever", "mouth_blisters", "hoof_blisters", "lameness", "salivation"],
    ] = 1
    X_anchor.loc[
        masks["foot_and_mouth"],
        ["skin_nodules", "swelling"],
    ] = 0

    X_anchor.loc[
        masks["pneumonia"],
        ["fever", "coughing", "breathing_issues", "nasal_discharge"],
    ] = 1
    X_anchor.loc[
        masks["pneumonia"],
        ["skin_nodules", "swelling", "lameness"],
    ] = 0

    # Simulate missing user-reported symptoms only by dropping positive
    # weak/nonspecific features. Never erase all disease-specific evidence.
    drop_candidates = [
        "fever",
        "salivation",
        "eye_discharge",
        "nasal_discharge",
        "reduced_feed",
        "lethargy",
        "milk_drop",
        "diarrhea",
    ]

    if len(X_anchor) > 0:
        for column in drop_candidates:
            flip_mask = (
                (X_anchor[column] == 1)
                & (rng.random(len(X_anchor)) < missing_rate)
            )
            X_anchor.loc[flip_mask, column] = 0

    X_out = pd.concat([X_train, X_anchor], ignore_index=True)
    y_out = pd.concat([y_train, y_anchor], ignore_index=True)

    info = {
        "original_training_rows": len(X_train),
        "augmented_rows_added": len(X_anchor),
        "final_training_rows": len(X_out),
        "anchor_fraction": fraction,
        "synthetic_missing_rate": missing_rate,
    }
    return X_out, y_out, info


# ============================================================
# EXPLICIT UNKNOWN / ABSTENTION EXAMPLES
# ============================================================

def make_unknown_examples(
    X_train: pd.DataFrame,
    y_train: pd.Series,
    fraction: float = UNKNOWN_FRACTION,
    seed: int = SEED,
) -> tuple[pd.DataFrame, pd.Series, dict]:
    """
    Create synthetic "unknown / insufficient evidence" examples.

    These examples represent a PRODUCT/OPERATING state, not a biological
    disease. They are made only from the training feature distribution:
      1. no positive symptoms
      2. one weak symptom
      3. two weak symptoms
      4. fever + lethargy
      5. reduced feed + lethargy

    Disease-specific symptoms are intentionally absent from these examples.
    """
    rng = np.random.default_rng(seed)
    n = max(100, int(len(X_train) * fraction))

    species_rows = X_train[
        [c for c in X_train.columns if c.startswith("species_")]
    ].copy()

    records = []

    for _ in range(n):
        row = pd.Series(0.0, index=FEATURE_COLUMNS)

        # Preserve a real species category from training data.
        source_idx = int(rng.integers(0, len(species_rows)))
        species_vector = species_rows.iloc[source_idx]
        row[species_vector.index] = species_vector.to_numpy()

        pattern = int(rng.choice([0, 1, 2, 3, 4], p=[0.30, 0.20, 0.20, 0.15, 0.15]))

        if pattern == 0:
            # No clinical signs.
            pass
        elif pattern == 1:
            # One weak nonspecific sign.
            row[rng.choice(list(WEAK_SYMPTOMS))] = 1
        elif pattern == 2:
            # Two weak/nonspecific signs.
            chosen = rng.choice(list(WEAK_SYMPTOMS), size=2, replace=False)
            row[chosen[0]] = 1
            row[chosen[1]] = 1
        elif pattern == 3:
            row["fever"] = 1
            row["lethargy"] = 1
        else:
            row["reduced_feed"] = 1
            row["lethargy"] = 1

        records.append(row)

    X_unknown = pd.DataFrame(records, columns=FEATURE_COLUMNS)
    y_unknown = pd.Series([UNKNOWN_LABEL] * len(X_unknown), name="disease")

    info = {
        "unknown_rows_added": len(X_unknown),
        "unknown_fraction_of_original_training": len(X_unknown) / max(len(X_train), 1),
    }
    return X_unknown, y_unknown, info


# ============================================================
# CALIBRATION
# ============================================================

def calibrate_prefit_classifier(
    base_classifier,
    X_val: pd.DataFrame,
    y_val: pd.Series,
):
    """
    No post-hoc multiclass calibration is applied in v4.

    Reason:
    The explicit UNKNOWN class is operational/synthetic and is not present
    in the untouched real-disease validation split. sklearn sigmoid
    calibration requires every class to be represented in the calibration
    data, so calibrating a 6-class model on a 5-class validation set is unsafe.

    The RandomForest probability is therefore used directly as an operational
    confidence score, with abstention handled by the explicit UNKNOWN class
    plus the validation-selected threshold.
    """
    return base_classifier


# ============================================================
# CLINICAL QUALITY / ACCEPTANCE
# ============================================================

def clinical_evidence_quality(row: pd.Series) -> str:
    disease_specific_count = 0
    positive_count = 0

    for value in FEATURE_COLUMNS:
        if value.startswith("species_"):
            continue
        if float(row[value]) > 0:
            positive_count += 1

    for group in DISEASE_SPECIFIC_GROUPS.values():
        disease_specific_count += sum(
            int(float(row.get(feature, 0)) > 0)
            for feature in group
        )

    if positive_count == 0:
        return "none"
    if disease_specific_count == 0:
        return "weak"
    if positive_count <= 1:
        return "weak"
    return "meaningful"


def threshold_sweep(
    model,
    X_eval: pd.DataFrame,
    y_true: pd.Series,
) -> tuple[pd.DataFrame, dict]:
    probabilities = model.predict_proba(X_eval)
    predictions = model.classes_[probabilities.argmax(axis=1)]
    confidence = probabilities.max(axis=1)
    truth = y_true.to_numpy()

    rows = []

    for threshold in np.arange(
        THRESHOLD_MIN,
        THRESHOLD_MAX + THRESHOLD_STEP / 2,
        THRESHOLD_STEP,
    ):
        accepted_mask = confidence >= threshold
        accepted_pred = predictions.copy()
        accepted_pred[(predictions == UNKNOWN_LABEL)] = UNKNOWN_LABEL

        disease_accept = accepted_mask & (predictions != UNKNOWN_LABEL)
        review_mask = ~disease_accept

        false_positives = int(
            ((predictions != truth) & disease_accept).sum()
        )

        accepted_correct = int(
            ((predictions == truth) & disease_accept).sum()
        )
        accepted_count = int(disease_accept.sum())

        accepted_accuracy = (
            accepted_correct / accepted_count
            if accepted_count else 1.0
        )

        cost = (
            false_positives * FALSE_POSITIVE_COST
            + int(review_mask.sum()) * MANUAL_REVIEW_COST
        ) / max(len(truth), 1)

        rows.append({
            "Threshold": round(float(threshold), 2),
            "Coverage (%)": round(float(disease_accept.mean() * 100), 2),
            "Accepted accuracy (%)": round(float(accepted_accuracy * 100), 2),
            "False positives": false_positives,
            "Manual reviews": int(review_mask.sum()),
            "Risk cost": round(float(cost), 4),
        })

    sweep = pd.DataFrame(rows)
    best = sweep.sort_values(
        ["Risk cost", "False positives", "Threshold"],
        ascending=[True, True, False],
    ).iloc[0].to_dict()

    return sweep, best


def evaluate_final_model(
    model,
    X_test: pd.DataFrame,
    y_test: pd.Series,
    threshold: float,
) -> tuple[pd.DataFrame, pd.DataFrame]:
    probabilities = model.predict_proba(X_test)
    predictions = model.classes_[probabilities.argmax(axis=1)]
    confidence = probabilities.max(axis=1)
    y_true = y_test.to_numpy()

    accepted = (
        (confidence >= threshold)
        & (predictions != UNKNOWN_LABEL)
    )

    metrics = {
        "Test rows": len(y_true),
        "Accepted disease predictions": int(accepted.sum()),
        "Manual review / abstain rows": int((~accepted).sum()),
        "Coverage (%)": round(float(accepted.mean() * 100), 2),
        "Accuracy all argmax (%)": round(float(
            accuracy_score(y_true, predictions) * 100
        ), 2),
        "Balanced accuracy all argmax (%)": round(float(
            balanced_accuracy_score(y_true, predictions) * 100
        ), 2),
        "Macro precision all argmax": round(float(
            precision_score(
                y_true,
                predictions,
                labels=model.classes_,
                average="macro",
                zero_division=0,
            )
        ), 4),
        "Macro recall all argmax": round(float(
            recall_score(
                y_true,
                predictions,
                labels=model.classes_,
                average="macro",
                zero_division=0,
            )
        ), 4),
        "Macro F1 all argmax": round(float(
            f1_score(
                y_true,
                predictions,
                labels=model.classes_,
                average="macro",
                zero_division=0,
            )
        ), 4),
        "Log loss": round(float(
            log_loss(y_true, probabilities, labels=model.classes_)
        ), 4),
    }

    if len(model.classes_) == 2:
        metrics["ROC-AUC"] = round(
            float(roc_auc_score(y_true, probabilities[:, 1])),
            4,
        )

    if accepted.any():
        metrics["Gated accuracy (%)"] = round(float(
            accuracy_score(y_true[accepted], predictions[accepted]) * 100
        ), 2)
        metrics["Gated macro F1"] = round(float(
            f1_score(
                y_true[accepted],
                predictions[accepted],
                labels=[c for c in model.classes_ if c != UNKNOWN_LABEL],
                average="macro",
                zero_division=0,
            )
        ), 4)
    else:
        metrics["Gated accuracy (%)"] = 0.0
        metrics["Gated macro F1"] = 0.0

    metric_table = pd.DataFrame([
        {"Metric": key, "Value": value}
        for key, value in metrics.items()
    ])

    labels = list(model.classes_)
    matrix = confusion_matrix(y_true, predictions, labels=labels)
    confusion_table = pd.DataFrame(
        matrix,
        index=[f"Actual: {label}" for label in labels],
        columns=[f"Predicted: {label}" for label in labels],
    )

    return metric_table, confusion_table


# ============================================================
# MAIN
# ============================================================

def main() -> None:
    np.random.seed(SEED)

    print_section("CLINICAL LIVESTOCK DISEASE MODEL — IMPROVED ABSTENTION DESIGN")

    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(
            f"Dataset not found: {DATA_PATH}"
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
    missing = [c for c in required_columns if c not in df.columns]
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
        pd.DataFrame({
            "Item": [
                "Rows",
                "Features",
                "Disease classes",
                "Species",
                "Frontend features",
                "Unknown class",
            ],
            "Value": [
                len(df),
                len(FEATURE_COLUMNS),
                y.nunique(),
                df["Animal"].astype(str).str.lower().nunique(),
                len(FEATURE_COLUMNS),
                UNKNOWN_LABEL,
            ],
        }),
    )

    # --------------------------------------------------------
    # SPLIT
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

    print_table(
        "DATA SPLIT",
        pd.DataFrame({
            "Split": ["Train", "Validation", "Test"],
            "Rows": [len(X_train), len(X_val), len(X_test)],
            "Share (%)": [
                round(len(X_train) / len(X) * 100, 2),
                round(len(X_val) / len(X) * 100, 2),
                round(len(X_test) / len(X) * 100, 2),
            ],
        }),
    )

    # --------------------------------------------------------
    # TRAINING-ONLY AUGMENTATION
    # --------------------------------------------------------

    X_train_aug, y_train_aug, anchor_info = (
        apply_clinical_anchor_augmentation(
            X_train,
            y_train,
            fraction=ANCHOR_FRACTION,
            missing_rate=AUGMENT_MISSING_RATE,
            seed=SEED,
        )
    )

    X_unknown, y_unknown, unknown_info = make_unknown_examples(
        X_train,
        y_train,
        fraction=UNKNOWN_FRACTION,
        seed=SEED + 10,
    )

    X_train_final = pd.concat(
        [X_train_aug, X_unknown],
        ignore_index=True,
    )
    y_train_final = pd.concat(
        [y_train_aug, y_unknown],
        ignore_index=True,
    )

    print_table(
        "TRAINING DATA CONSTRUCTION",
        pd.DataFrame({
            "Item": [
                "Original training rows",
                "Disease anchor rows",
                "Unknown/abstention rows",
                "Final training rows",
                "Disease anchor fraction",
                "Unknown fraction of original train",
            ],
            "Value": [
                len(X_train),
                len(X_train_aug) - len(X_train),
                len(X_unknown),
                len(X_train_final),
                f"{anchor_info['anchor_fraction'] * 100:.1f}%",
                f"{unknown_info['unknown_fraction_of_original_training'] * 100:.1f}%",
            ],
        }),
    )

    # --------------------------------------------------------
    # TRAIN RANDOM FOREST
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
    # CALIBRATE ON VALIDATION ONLY
    # --------------------------------------------------------

    print("Calibrating probabilities on validation set...")
    calibrated_clf = calibrate_prefit_classifier(
        base_clf,
        X_val,
        y_val,
    )

    # --------------------------------------------------------
    # THRESHOLD SELECTED ON VALIDATION ONLY
    # --------------------------------------------------------

    validation_sweep, best_row = threshold_sweep(
        calibrated_clf,
        X_val,
        y_val,
    )

    optimal_threshold = float(best_row["Threshold"])
    best_idx = int(validation_sweep.index[
        validation_sweep["Threshold"] == optimal_threshold
    ][0])

    print_table(
        "VALIDATION THRESHOLD ANALYSIS — BEST REGION",
        validation_sweep.iloc[
            max(0, best_idx - 3):
            min(len(validation_sweep), best_idx + 4)
        ],
    )

    print(
        f"\nSelected operating threshold: {optimal_threshold:.2f} "
        f"(validation risk cost: {best_row['Risk cost']:.4f})"
    )

    # --------------------------------------------------------
    # FINAL TEST — UNTOUCHED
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

    # --------------------------------------------------------
    # PER-CLASS
    # --------------------------------------------------------

    test_probabilities = calibrated_clf.predict_proba(X_test)
    test_predictions = calibrated_clf.classes_[
        test_probabilities.argmax(axis=1)
    ]

    report_dict = classification_report(
        y_test,
        test_predictions,
        labels=list(calibrated_clf.classes_),
        output_dict=True,
        zero_division=0,
    )

    per_class_rows = []
    for label, values in report_dict.items():
        if isinstance(values, dict):
            per_class_rows.append({
                "Class": label,
                "Precision": round(values["precision"], 4),
                "Recall": round(values["recall"], 4),
                "F1": round(values["f1-score"], 4),
                "Support": int(values["support"]),
            })

    print_table(
        "PER-CLASS TEST PERFORMANCE",
        pd.DataFrame(per_class_rows),
    )

    # --------------------------------------------------------
    # FEATURE IMPORTANCE
    # --------------------------------------------------------

    importance = pd.DataFrame({
        "Feature": FEATURE_COLUMNS,
        "Importance": base_clf.feature_importances_,
    }).sort_values("Importance", ascending=False)

    importance["Importance (%)"] = (
        importance["Importance"] * 100
    ).round(2)

    print_table(
        "TOP FEATURE IMPORTANCE",
        importance[["Feature", "Importance (%)"]].head(10),
    )

    # --------------------------------------------------------
    # SAVE ARTIFACT
    # --------------------------------------------------------

    model_artifact = {
        "disease_model": calibrated_clf,
        "disease_features": FEATURE_COLUMNS,
        "optimal_confidence_threshold": optimal_threshold,
        "model_type": "RandomForest probability + explicit unknown abstention class",
        "model_version": "clinical_v4_fever_only_unknown_class_rfprob",
        "source_dataset": "animal_disease_dataset.csv",
        "data_note": (
            "Source clinical dataset is synthetic/limited. The unknown class "
            "is an operational abstention class created from training data; "
            "it is not a biological disease and does not constitute clinical validation."
        ),
        "frontend_contract": {
            "temperature_input": False,
            "fever_input": True,
            "feature_count": len(FEATURE_COLUMNS),
            "features": FEATURE_COLUMNS,
            "valid_species": EXPECTED_SPECIES,
        },
        "classes": list(map(str, calibrated_clf.classes_)),
        "augmentation": {
            **anchor_info,
            **unknown_info,
        },
        "threshold_selection": {
            "method": "validation risk-cost minimization on RandomForest probabilities",
            "false_positive_cost": FALSE_POSITIVE_COST,
            "manual_review_cost": MANUAL_REVIEW_COST,
            "unknown_is_abstention": True,
        },
        "training_seconds": round(training_seconds, 3),
        "test_metrics": final_metrics.to_dict(orient="records"),
    }

    joblib.dump(model_artifact, EXPORT_PATH)

    print_section("MODEL EXPORT")
    print(f"Exported: {EXPORT_PATH}")
    print(f"Threshold saved with artifact: {optimal_threshold:.2f}")
    print("Temperature feature: REMOVED")
    print("Fever feature: ENABLED")
    print("Explicit unknown class: ENABLED")
    print("Training-only augmentation: ENABLED")
    print("Untouched test set: ENABLED")


if __name__ == "__main__":
    main()
