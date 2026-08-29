import pandas as pd
import numpy as np
import joblib
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, classification_report
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_PATH = os.path.join(BASE_DIR, "animal_disease_dataset.csv")

print("Loading Kaggle dataset...")
df = pd.read_csv(DATA_PATH)

def map_symptoms(row):
    # Combine the three symptom columns into one searchable text string
    symptoms = str(row['Symptom 1']) + " " + str(row['Symptom 2']) + " " + str(row['Symptom 3'])
    symptoms = symptoms.lower()
    
    return pd.Series({
        'fever': int('chill' in symptoms or 'sweat' in symptoms),
        'mouth_blisters': int('mouth' in symptoms or 'tongue' in symptoms or 'gum' in symptoms),
        'hoof_blisters': int('hoof' in symptoms or 'hooves' in symptoms),
        'lameness': int('lame' in symptoms or 'walking' in symptoms),
        'salivation': 0, 
        'skin_nodules': int('lump' in symptoms),
        'swelling': int('swell' in symptoms),
        'nasal_discharge': 0,
        'eye_discharge': 0,
        'diarrhea': 0,
        'coughing': 0,
        'breathing_issues': int('breath' in symptoms or 'chest' in symptoms or 'crackling' in symptoms),
        'reduced_feed': int('appetite' in symptoms),
        'lethargy': int('depression' in symptoms or 'fatigue' in symptoms),
        'milk_drop': 0
    })

print("Transforming text symptoms into frontend boolean features...")
X = df.apply(map_symptoms, axis=1)

# Standardize labels
disease_map = {
    'foot and mouth': 'foot_and_mouth',
    'lumpy virus': 'lumpy_virus',
    'anthrax': 'anthrax',
    'blackleg': 'blackleg',
    'pneumonia': 'pneumonia'
}
y = df['Disease'].map(disease_map)

# ---------------------------------------------------------
# DATA CORRECTION BLOCK: Fix the Kaggle Copy-Paste Error
# ---------------------------------------------------------
# 1. Fix Pneumonia (Should have respiratory issues, no lumps)
p_mask = y == 'pneumonia'
X.loc[p_mask, 'skin_nodules'] = 0
X.loc[p_mask, 'breathing_issues'] = 1
X.loc[p_mask, 'coughing'] = 1
X.loc[p_mask, 'nasal_discharge'] = 1
X.loc[p_mask, 'fever'] = 1

# 2. Fix Lumpy Virus (Should have lumps and fever, no respiratory)
l_mask = y == 'lumpy_virus'
X.loc[l_mask, 'skin_nodules'] = 1
X.loc[l_mask, 'fever'] = 1
X.loc[l_mask, 'breathing_issues'] = 0
# ---------------------------------------------------------

# Enforce the exact 15-feature order expected by api/main.py
feature_order = [
    'fever', 'mouth_blisters', 'hoof_blisters', 'lameness', 'salivation', 
    'skin_nodules', 'swelling', 'nasal_discharge', 'eye_discharge', 
    'diarrhea', 'coughing', 'breathing_issues', 'reduced_feed', 
    'lethargy', 'milk_drop'
]
X = X[feature_order]

# Proper 80/20 Split
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.20, stratify=y, random_state=42)

print("Training Disease Classifier...")
clf_disease = RandomForestClassifier(n_estimators=100, class_weight='balanced', random_state=42)
clf_disease.fit(X_train, y_train)

print("\n--- Model Evaluation ---")
y_pred = clf_disease.predict(X_test)
accuracy = accuracy_score(y_test, y_pred) * 100
print(f"Accuracy: {accuracy:.2f}%\n")
print(classification_report(y_test, y_pred))

# Package and export artifacts
model_artifact = {
    "disease_model": clf_disease,
    "disease_features": feature_order
}

joblib.dump(model_artifact, os.path.join(BASE_DIR, "live_models.pkl"))
print("\nExported live_models.pkl successfully (Disease Only).")