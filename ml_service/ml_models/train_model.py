import pandas as pd
import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
import os

# Define paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
SYMPTOM_DATA_PATH = os.path.join(BASE_DIR, 'merged_livestock_symptom_dataset.csv')
URGENCY_DATA_PATH = os.path.join(BASE_DIR, 'livestock_urgency_dataset.csv')

print("Loading datasets...")
df_symptom = pd.read_csv(SYMPTOM_DATA_PATH)
df_urgency = pd.read_csv(URGENCY_DATA_PATH)

# --- Model 1: Disease Classifier ---
# Isolate binary symptom columns and the target
feature_cols = [col for col in df_symptom.columns if col.startswith('symptom_')]
X_disease = df_symptom[feature_cols]
y_disease = df_symptom['disease']

print("Training Disease Classifier...")
disease_clf = RandomForestClassifier(n_estimators=100, random_state=42)
disease_clf.fit(X_disease, y_disease)

# --- Model 2: Urgency Classifier ---
# Use the same symptom columns plus days_since_onset (available in urgency dataset)
urgency_feature_cols = [col for col in df_urgency.columns if col.startswith('symptom_')] + ['days_since_onset']
X_urgency = df_urgency[urgency_feature_cols]
y_urgency = df_urgency['urgency_level']

print("Training Urgency Classifier...")
urgency_clf = RandomForestClassifier(n_estimators=100, random_state=42)
urgency_clf.fit(X_urgency, y_urgency)

# Package and export artifacts
model_artifact = {
    "disease_model": disease_clf,
    "disease_features": feature_cols,
    "urgency_model": urgency_clf,
    "urgency_features": urgency_feature_cols
}

joblib.dump(model_artifact, os.path.join(BASE_DIR, "live_models.pkl"))
print("Exported live_models.pkl successfully.")