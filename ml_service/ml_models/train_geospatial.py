import pandas as pd
import numpy as np
import os
import joblib
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import MinMaxScaler
from sklearn.metrics import classification_report, accuracy_score

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

print("Loading Official NADRES v2 dataset...")
csv_path = os.path.join(BASE_DIR, 'NADRES v2 Sample Dataset.csv')
df = pd.read_csv(csv_path)

disease_mapping = {
    'Anthrax': 'anthrax', 'Black quarter': 'blackleg',
    'Foot and mouth disease': 'foot_and_mouth',
    'Lumpy Skin Diseases': 'lumpy_virus',
    'Haemorrhagic septicaemia': 'pneumonia'
}
df = df[df['disease_name'].isin(disease_mapping.keys())].copy()
df['disease'] = df['disease_name'].map(disease_mapping)
disease_encoded = {'anthrax': 1, 'blackleg': 2, 'foot_and_mouth': 3, 'lumpy_virus': 4, 'pneumonia': 5}
df['disease_code'] = df['disease'].map(disease_encoded)

# Scale environmental variables
df['temp'] = MinMaxScaler(feature_range=(15, 45)).fit_transform(df[['Air_temp']])
df['humidity'] = MinMaxScaler(feature_range=(20, 95)).fit_transform(df[['Relative_humidity']])
df['rainfall'] = MinMaxScaler(feature_range=(0, 500)).fit_transform(df[['Precipitation']])

# STRICT ISOLATION: Only use pure environmental predictors
X = df[['disease_code', 'temp', 'humidity', 'rainfall']]
y = df['out'] 

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42, stratify=y)

rf_env = RandomForestClassifier(n_estimators=100, class_weight='balanced', random_state=42)
rf_env.fit(X_train, y_train)
y_pred = rf_env.predict(X_test)

print("\n--- Environmental ML Model Evaluation ---")
print(f"Realistic Accuracy: {accuracy_score(y_test, y_pred) * 100:.2f}%\n")
print(classification_report(y_test, y_pred))

model_path = os.path.join(BASE_DIR, 'geo_risk_model.pkl')
joblib.dump({'risk_model': rf_env, 'disease_map': disease_encoded, 'features': list(X.columns)}, model_path)
print("Clean Environmental Model exported.")