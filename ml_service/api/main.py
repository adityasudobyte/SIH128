import os
import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional

app = FastAPI(title="LiveStock ML Microservice")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "ml_models", "live_models.pkl")
model_artifact = joblib.load(MODEL_PATH) if os.path.exists(MODEL_PATH) else None

class PredictionRequest(BaseModel):
    animal_type: str = Field(..., example="cow")
    symptoms: List[str] = Field(..., example=["symptom_fever", "symptom_skin_lesions"])
    days_since_onset: int = Field(1, example=3)

class PredictionResponse(BaseModel):
    predicted_disease: str
    confidence: float
    urgency_level: str

@app.get("/health")
def health():
    return {
        "status": "healthy",
        "model_loaded": model_artifact is not None
    }

@app.post("/predict", response_model=PredictionResponse)
def predict(payload: PredictionRequest):
    if not model_artifact:
        raise HTTPException(status_code=503, detail="Model artifact missing.")

    try:
        disease_clf = model_artifact["disease_model"]
        disease_features = model_artifact["disease_features"]
        urgency_clf = model_artifact["urgency_model"]
        urgency_features = model_artifact["urgency_features"]

        # Map string list to 0/1 binary array for disease prediction
        disease_input = np.array([1 if feature in payload.symptoms else 0 for feature in disease_features]).reshape(1, -1)
        disease_input_df = pd.DataFrame(disease_input, columns=disease_features)
        
        disease_probs = disease_clf.predict_proba(disease_input_df)[0]
        max_idx = int(np.argmax(disease_probs))
        predicted_disease = str(disease_clf.classes_[max_idx])
        confidence = float(round(disease_probs[max_idx], 2))

        # Map input for urgency prediction (symptoms + days_since_onset)
        urgency_input = np.array([1 if feature in payload.symptoms else 0 for feature in urgency_features[:-1]] + [payload.days_since_onset]).reshape(1, -1)
        urgency_input_df = pd.DataFrame(urgency_input, columns=urgency_features)
        
        predicted_urgency = urgency_clf.predict(urgency_input_df)[0]

        return {
            "predicted_disease": predicted_disease,
            "confidence": confidence,
            "urgency_level": str(predicted_urgency)
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/")
def root():
    return {
        "status": "online",
        "service": "LiveStock ML Microservice",
        "docs_url": "/docs"
    }
