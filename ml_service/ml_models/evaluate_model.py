import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, classification_report
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Load Data
df_symptom = pd.read_csv(os.path.join(BASE_DIR, 'merged_livestock_symptom_dataset.csv'))
df_urgency = pd.read_csv(os.path.join(BASE_DIR, 'livestock_urgency_dataset.csv'))

# --- 1. Evaluate Urgency Classifier ---
print("--- Urgency Model Evaluation ---")
urgency_features = [col for col in df_urgency.columns if col.startswith('symptom_')] + ['days_since_onset']
X_u = df_urgency[urgency_features]
y_u = df_urgency['urgency_level']

# Split: 80% Training, 20% Testing
X_train_u, X_test_u, y_train_u, y_test_u = train_test_split(X_u, y_u, test_size=0.2, random_state=42)

clf_u = RandomForestClassifier(n_estimators=100, random_state=42)
clf_u.fit(X_train_u, y_train_u)
y_pred_u = clf_u.predict(X_test_u)

print(f"Overall Accuracy: {accuracy_score(y_test_u, y_pred_u) * 100:.2f}%\n")
print(classification_report(y_test_u, y_pred_u))

# --- 2. Evaluate Disease Classifier ---
print("\n--- Disease Model Evaluation ---")
# Apply the exact same filter used in training
top_5_diseases = ['anthrax', 'blackleg', 'foot_and_mouth', 'lumpy_virus', 'pneumonia']
df_symptom_filtered = df_symptom[df_symptom['disease'].isin(top_5_diseases)].copy()

p_mask = df_symptom_filtered['disease'] == 'pneumonia'
df_symptom_filtered.loc[p_mask, ['symptom_coughing', 'symptom_labored_breathing', 'symptom_discharge_nasal']] = 1
df_symptom_filtered.loc[p_mask, 'symptom_skin_lesions'] = 0

disease_features = [col for col in df_symptom_filtered.columns if col.startswith('symptom_')]
X_d = df_symptom_filtered[disease_features]
y_d = df_symptom_filtered['disease']

X_train_d, X_test_d, y_train_d, y_test_d = train_test_split(X_d, y_d, test_size=0.2, random_state=42)

clf_d = RandomForestClassifier(n_estimators=100, random_state=42)
clf_d.fit(X_train_d, y_train_d)
y_pred_d = clf_d.predict(X_test_d)

print(f"Overall Accuracy: {accuracy_score(y_test_d, y_pred_d) * 100:.2f}%\n")
print(classification_report(y_test_d, y_pred_d, zero_division=0))