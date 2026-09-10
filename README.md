# Multimodal Livestock Disease Surveillance System (SIH128)

An AI-powered livestock disease surveillance and clinical decision-support system designed for the **early detection, triage, and epidemiological monitoring of livestock diseases**.

The platform combines:

* **Local TFLite computer vision** for livestock image classification
* **Clinical symptom-based machine learning** using a calibrated Random Forest model
* **Multimodal fusion** of visual and clinical predictions
* **Urgency assessment** based on symptoms, vaccination status, onset, and model evidence
* **Potential secondary-condition detection** when clinical and visual models disagree
* **NADRES-based historical geospatial risk analysis**
* **Live weather context** through Open-Meteo
* **Local case-surveillance pressure scoring**
* **Multilingual veterinary advisories**
* **PostgreSQL persistence** through the backend
* **React/Vite PWA frontend** for field use

The system is intended to support **farmers, field veterinarians, para-veterinary workers, and animal-health authorities** by combining animal-level clinical information with geographical disease-risk information.

> **Disclaimer:** This system is a clinical decision-support and surveillance tool. AI predictions are not a substitute for diagnosis by a qualified veterinarian.

---

# System Architecture

```text
┌─────────────────────────────────────────────────────────────┐
│                      React + Vite PWA                      │
│                                                             │
│  • Animal information                                       │
│  • Symptoms                                                  │
│  • Vaccination status                                       │
│  • Disease image                                             │
│  • GPS / location                                            │
│  • Diagnostic results                                       │
│  • Urgency                                                   │
│  • Outbreak-risk information                                 │
│  • Multilingual advisories                                  │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                    Node.js + Express                        │
│                         Backend                             │
│                                                             │
│  • API Gateway                                              │
│  • Request validation                                        │
│  • Business logic                                            │
│  • ML service orchestration                                  │
│  • PostgreSQL persistence                                    │
└───────────────┬─────────────────────────────┬────────────────┘
                │                             │
                ▼                             ▼
┌──────────────────────────────┐   ┌──────────────────────────┐
│      Python FastAPI          │   │       PostgreSQL          │
│      ML Microservice         │   │         Database          │
│                              │   │                          │
│ • TFLite image inference     │   │ • Case records            │
│ • Random Forest symptoms     │   │ • Animal information      │
│ • Multimodal fusion          │   │ • Diagnostic results      │
│ • Urgency assessment         │   │ • Location information    │
│ • NADRES risk model          │   │ • Surveillance data       │
│ • Weather context            │   │                          │
│ • Multilingual advisories    │   └──────────────────────────┘
└──────────────┬───────────────┘
               │
       ┌───────┴─────────┐
       ▼                 ▼
┌───────────────┐  ┌─────────────────┐
│ Local TFLite  │  │ NADRES Historical│
│ Vision Model  │  │ Risk Model       │
│               │  │                  │
│ FMD / Healthy │  │ Disease +        │
│ / LSD         │  │ District Risk    │
└───────────────┘  └─────────────────┘
```

---

# Technology Stack

## Frontend

* React
* Vite
* Progressive Web App (PWA)
* Responsive interface
* Multilingual UI
* Field-oriented workflow

## Backend

* Node.js
* Express.js
* REST APIs
* Authentication/validation middleware
* ML-service orchestration
* PostgreSQL integration

## ML Microservice

* Python 3.9.18
* FastAPI
* Uvicorn
* Pydantic
* Scikit-learn
* Joblib
* Pandas
* NumPy
* Pillow
* TFLite Runtime
* TensorFlow Lite fallback for local development

## Computer Vision

The current image-classification pipeline uses a **local TensorFlow Lite model**:

```text
vision_model_v2.tflite
```

The service first attempts to use:

```python
tflite_runtime.interpreter
```

and falls back to:

```python
tensorflow.lite
```

when `tflite-runtime` is unavailable.

The model currently predicts three classes:

```text
fmd
healthy
lsd
```

which are mapped internally to:

```text
foot_and_mouth
healthy
lumpy_virus
```

respectively.

## Clinical Machine Learning

The symptom-analysis pipeline uses a serialized calibrated ML artifact:

```text
live_models_calibrated.pkl
```

The artifact provides the clinical disease model and expected feature schema.

The clinical feature set includes:

* Temperature
* Fever
* Mouth blisters
* Hoof blisters
* Lameness
* Salivation
* Skin nodules
* Swelling
* Nasal discharge
* Eye discharge
* Diarrhea
* Coughing
* Breathing issues
* Reduced feed
* Lethargy
* Milk drop
* Species indicators

## Geospatial Risk Analysis

The system uses:

```text
geo_risk_model.pkl
```

as the deployed **NADRES historical geospatial risk model**.

The model requires a compatible disease and district feature schema and validates the artifact before inference.

## Weather Context

The outbreak-risk endpoint retrieves current:

* Temperature
* Relative humidity
* Precipitation

from **Open-Meteo**.

The current weather values are returned as contextual information and are **not fed into the deployed NADRES ML model** because the current artifact requires only the relevant disease and district features.

---

# Project Structure

```text
LiveStock/
│
├── ml_service/
│   │
│   ├── api/
│   │   └── main.py
│   │       # FastAPI ML microservice
│   │
│   ├── ml_models/
│   │   ├── live_models_calibrated.pkl
│   │   │   # Calibrated clinical disease model
│   │   │
│   │   ├── vision_model_v2.tflite
│   │   │   # Local image-classification model
│   │   │
│   │   ├── geo_risk_model.pkl
│   │   │   # NADRES historical geospatial risk model
│   │   │
│   │   └── animal_disease_dataset.csv
│   │       # Clinical training dataset
│   │
│   ├── requirements.txt
│       # Python dependencies 
│       
│
├── Backend/
│   │
│   ├── config/
│   │   # Database and application configuration
│   │
│   ├── controllers/
│   │   # Request handlers
│   │
│   ├── middleware/
│   │   # Validation/authentication/error handling
│   │
│   ├── models/
│   │   # Database models
│   │
│   ├── routes/
│   │   # Express routes
│   │
│   ├── services/
│   │   └── mlService.js
│   │       # ML orchestration
│   │
│   ├── package.json
│   └── server.js
│       # Express entry point
│
├── Frontend/
│   └── ...
│       # React + Vite PWA
│
├── .gitignore
└── README.md
```

---

# Getting Started

## Prerequisites

Install:

* Python **3.9.18**
* Node.js **18+**
* npm
* PostgreSQL

The application may also require external network access for services such as:

* Open-Meteo reverse/current-weather requests
* Nominatim reverse geocoding

The current Python service reads environment configuration from `.env`.

---

# 1. ML Microservice Setup

Navigate to:

```bash
cd ml_service
```

## Create a virtual environment

### Windows PowerShell

```powershell
python -m venv venv
.\venv\Scripts\activate
```

### Linux / macOS

```bash
python3 -m venv venv
source venv/bin/activate
```

## Install dependencies

```bash
pip install -r requirements.txt
```

## Run the FastAPI service

```bash
uvicorn api.main:app --reload
```

The default development server is:

```text
http://127.0.0.1:8000
```

Swagger documentation:

```text
http://127.0.0.1:8000/docs
```

---

# 2. Node.js Backend Setup

Open a separate terminal:

```bash
cd Backend
```

Install dependencies:

```bash
npm install
```

Create the backend environment file according to the variables required by your backend.

At minimum, the ML service URL should point to:

```env
ML_SERVICE_URL=http://127.0.0.1:8000
```

Start the backend:

```bash
npm run dev
```

or:

```bash
node server.js
```

---

# 3. Frontend Setup

Open another terminal:

```bash
cd Frontend
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

The Vite frontend is normally available at:

```text
http://localhost:5173
```

---

# ML Service Endpoints

The current `main.py` exposes the following endpoints:

| Method | Endpoint            | Description                                          |
| ------ | ------------------- | ---------------------------------------------------- |
| `GET`  | `/`                 | Basic service information                            |
| `GET`  | `/health`           | ML-model health/status information                   |
| `GET`  | `/system-status`    | Process/container memory monitoring                  |
| `POST` | `/predict-image`    | Local TFLite image classification                    |
| `POST` | `/analyze-symptoms` | Clinical ML prediction + multimodal fusion + urgency |
| `POST` | `/outbreak-risk`    | NADRES geospatial risk + surveillance pressure       |
| `POST` | `/advisory`         | Disease/urgency-based multilingual advisory          |

These routes correspond directly to the current FastAPI implementation.

---

# Image Classification Pipeline

The current image pipeline is fully local.

```text
Uploaded Image
      │
      ▼
10 MB Upload Limit
      │
      ▼
PIL Image Decode
      │
      ▼
RGB Conversion
      │
      ▼
Resize to 224 × 224
      │
      ▼
float32 NumPy Tensor
      │
      ▼
TFLite Interpreter
      │
      ▼
FMD / Healthy / LSD
      │
      ▼
Disease Label Mapping
      │
      ▼
Confidence Threshold
```

The service rejects empty files and image uploads larger than **10 MB** before inference.

The image is converted to RGB and resized to:

```text
224 × 224
```

before being passed to the TFLite interpreter.

The current class mapping is:

| TFLite Class | Application Disease |
| ------------ | ------------------- |
| `fmd`        | `foot_and_mouth`    |
| `lsd`        | `lumpy_virus`       |
| `healthy`    | `healthy`           |

The endpoint returns:

```json
{
  "status": "success",
  "engine": "tflite-local",
  "predicted_disease": "foot_and_mouth",
  "confidence": 0.95,
  "fallback_required": false
}
```

A prediction below the current **0.70 image confidence threshold** is returned as:

```text
predicted_disease = "unknown"
```

with `fallback_required = true`.

---

# Clinical Symptom Analysis

The `/analyze-symptoms` endpoint processes structured clinical data using the calibrated disease model.

The request includes information such as:

```text
Species
Temperature
Fever
Mouth blisters
Hoof blisters
Lameness
Skin nodules
Swelling
Breathing issues
Reduced feed
Lethargy
Salivation
Nasal discharge
Eye discharge
Diarrhea
Coughing
Milk drop
Vision prediction
Days since onset
Age
Vaccination status
Location
```

Boolean symptoms are converted into numerical features, while species is encoded into model-compatible indicator variables.

The model's expected feature order is read from the serialized artifact before inference. Any missing feature causes a feature-schema mismatch error rather than silently producing an incompatible prediction.

---

# Multimodal Fusion

The system combines clinical model output with the vision model prediction.

```text
              Clinical Symptoms
                     │
                     ▼
             Random Forest Model
                     │
                     ▼
             Clinical Prediction
                     │
                     │
Image ──► TFLite ──► Vision Prediction
                     │
                     ▼
               Fusion Logic
                     │
          ┌──────────┼──────────┐
          ▼          ▼          ▼
       Disease    Secondary    Fusion
       Result     Condition    Status
```

The current fusion logic distinguishes between several scenarios:

### Models Agree

When the visual and symptom predictions match, the system marks:

```text
fusion_status = models_agree
```

and increases the clinical confidence by 0.10, capped at 0.99.

### Vision Overrides Low Clinical Confidence

If the models disagree and the clinical model is below its configured confidence threshold, the visual prediction becomes primary.

### Conflicting Evidence

If the models disagree while the symptom model is above its acceptance threshold, the visual prediction remains primary and the symptom prediction is recorded as a:

```text
secondary_suspected_condition
```

The implementation explicitly treats this as **conflicting model evidence**, not automatic proof of co-infection.

### Below Threshold

If no vision prediction is available and the symptom model is below its configured acceptance threshold, the primary disease becomes:

```text
unknown
```

---

# Confidence Threshold

The clinical model uses:

```text
optimal_confidence_threshold
```

from the serialized model artifact.

If that value is unavailable, the current default is:

```text
0.94
```

This threshold is separate from the **0.70 image-model threshold** used by `/predict-image`.

---

# Urgency Assessment

The system generates four urgency levels:

```text
Low
Medium
High
Critical
```

The current implementation begins at:

```text
Medium
```

and escalates according to observed conditions.

Examples of escalation include:

### High

The case can become **High** when:

* Clinical and image predictions conflict
* The animal is unvaccinated
* Vaccination status is unknown/uncertain
* Fever is present with onset of two days or less
* The final prediction is `unknown`

### Critical

The current logic elevates the case to **Critical** when:

* Breathing issues are detected, or
* Diarrhea is detected

The endpoint returns both the urgency level and the reasons that caused escalation.

---

# Disease Advisories

The application maintains a local disease-specific Standard Operating Procedure/advisory mapping.

Current entries include:

```text
foot_and_mouth
lumpy_virus
anthrax
blackleg
pneumonia
unknown
```

Each entry contains advisory text in:

```text
English
Hindi
Marathi
```

For High and Critical cases, the system prepends an urgent veterinary-visit warning to the localized advisory.

---

# Geospatial Outbreak-Risk Pipeline

The `/outbreak-risk` endpoint combines:

1. Historical NADRES ML risk
2. Current local reported-case pressure
3. Geographic district information
4. Current weather context

The architecture is:

```text
Disease
   +
District
   +
Historical NADRES Model
   │
   ▼
NADRES ML Score
   │
   ├───────────────┐
   │               │
   ▼               ▼
Local Cases     Weather Context
   │               │
   ▼               │
Surveillance      │
Pressure          │
   │               │
   └──────┬────────┘
          ▼
   Final Risk Score
          │
          ▼
     Risk Zone
```

---

# District Resolution

The system first attempts to use an explicitly supplied district.

If a district is not supplied, it performs best-effort coordinate-based reverse geocoding using **Nominatim**. The resolved district is then checked against the exact district categories present in the deployed NADRES artifact.

The implementation also handles common district naming variants such as:

```text
Mysuru → Mysore
Belagavi → Belgaum
Tumakuru → Tumkur
Kalaburagi → Gulbarga
Ballari → Bellary
Shivamogga → Shimoga
Bengaluru → Bangalore
```

The system does not fabricate a district when resolution fails.

---

# Disease Mapping for NADRES

Application disease labels are mapped to the disease names expected by the NADRES artifact.

Examples include:

```text
foot_and_mouth      → foot_and_mouth
lumpy_virus         → lumpy_skin_disease
anthrax             → anthrax
blackleg            → black_quarter
pneumonia           → pneumonia
```

The implementation explicitly keeps **haemorrhagic septicaemia separate from pneumonia** rather than incorrectly merging the two diseases.

---

# Local Surveillance Pressure

The system calculates an operational surveillance score from the number of locally reported cases:

```text
surveillance_score =
min((local_cases_reported / 20) × 100, 100)
```

This is an **operational heuristic**, not an ML probability.

When the NADRES model is available, the final score combines:

```text
40% NADRES ML score
+
60% local surveillance pressure
```

When NADRES ML is unavailable, the system falls back to surveillance pressure alone.

---

# Risk Zones

The final score is converted into four operational zones:

| Risk Score | Zone   | Containment Radius | Interpretation                |
| ---------: | ------ | -----------------: | ----------------------------- |
|     `0–24` | Green  |             `0 km` | Low current surveillance risk |
|    `25–49` | Yellow |             `2 km` | Moderate surveillance concern |
|    `50–74` | Orange |             `5 km` | Elevated risk                 |
|   `75–100` | Red    |            `10 km` | High surveillance priority    |

The containment radius is an **operational surveillance value**, not a scientific estimate of transmission distance.

---

# Weather Integration

The system retrieves current weather data using Open-Meteo:

```text
Temperature
Relative Humidity
Precipitation
```

Weather is returned as contextual information:

```json
{
  "temperature": "30.1°C",
  "humidity": "65.0%",
  "rainfall": "0.0mm",
  "source_status": "live",
  "used_by_ml": false
}
```

The current NADRES model does **not** consume these weather values during prediction.

---

# Health and Resource Monitoring

The ML service provides:

```text
GET /health
```

which reports whether the:

* Clinical model is loaded
* Geospatial model is loaded
* Geospatial artifact is valid
* Vision model is loaded

It also provides:

```text
GET /system-status
```

for monitoring:

* Python process RAM
* Container RAM usage
* Total container RAM
* Approaching-OOM status for Render

---

# End-to-End Diagnostic Workflow

```text
                 Farmer / Veterinarian
                         │
                         ▼
                  React PWA Input
                         │
        ┌────────────────┼────────────────┐
        │                │                │
        ▼                ▼                ▼
     Symptoms          Image           Location
        │                │                │
        └────────────────┼────────────────┘
                         ▼
                 Node.js Backend
                         │
                         ▼
               Python FastAPI Service
                         │
          ┌──────────────┴──────────────┐
          │                             │
          ▼                             ▼
    /predict-image               /analyze-symptoms
          │                             │
          ▼                             ▼
    Local TFLite                Random Forest
          │                             │
          └──────────────┬──────────────┘
                         ▼
                  Multimodal Fusion
                         │
              ┌──────────┼──────────┐
              ▼          ▼          ▼
          Disease     Secondary    Urgency
          Prediction  Condition    Assessment
              │
              ▼
      Geospatial Trigger Check
              │
              ▼
        /outbreak-risk
              │
      ┌───────┴────────┐
      ▼                ▼
 NADRES ML        Local Cases
      │                │
      └────────┬───────┘
               ▼
         Final Risk Score
               │
               ▼
          Risk Zone
               │
               ▼
        PostgreSQL Record
               │
               ▼
        Unified Frontend
            Result
```

---

# Example Final Diagnostic Output

The symptom-analysis endpoint returns a structured result containing:

```json
{
  "prediction": {
    "disease": "foot_and_mouth",
    "secondary_suspected_condition": null,
    "secondary_complication": null,
    "confidence_score": 0.95,
    "acceptance_threshold": 0.94,
    "fusion_status": "models_agree"
  },
  "urgency_assessment": {
    "level": "High",
    "reasons": [
      "Animal is unvaccinated or vaccination status is unknown."
    ],
    "days_active": 2
  },
  "advisory": {
    "en": "...",
    "hi": "...",
    "mr": "..."
  },
  "geospatial_trigger_required": true
}
```

The exact response depends on the submitted case and model predictions. The current implementation exposes `secondary_complication` as a backwards-compatible alias for `secondary_suspected_condition`; it is not treated as proof of co-infection.

---

# Performance and Deployment Considerations

The vision pipeline is designed around **local TFLite inference** rather than loading a full TensorFlow stack where possible.

The service attempts to reduce memory usage by:

* Restricting TensorFlow thread counts
* Using `tflite_runtime` when available
* Loading the TFLite model directly
* Resizing uploaded images before inference
* Deleting large intermediate objects
* Monitoring process memory
* Limiting uploaded images to 10 MB

This architecture is particularly useful for constrained cloud instances where excessive TensorFlow memory consumption can cause out-of-memory failures.

---

# Data Flow Summary

```text
Animal Metadata
      │
      ├── Species
      ├── Age
      ├── Vaccination
      └── Days Since Onset
              │
              ▼
Clinical Symptoms ──────────────┐
              │                 │
              ▼                 │
       Random Forest            │
              │                 │
              ▼                 │
      Clinical Prediction       │
                                │
Image ──► TFLite Vision ────────┤
                                ▼
                         Multimodal Fusion
                                │
                  ┌─────────────┼─────────────┐
                  ▼             ▼             ▼
              Disease      Secondary      Urgency
              Prediction    Condition     Assessment
                                │
                                ▼
                          Risk Trigger
                                │
                                ▼
                      NADRES + Local Cases
                                │
                                ▼
                         Risk Score/Zone
                                │
                                ▼
                         Final Case Report
```

---

# Security

Never commit secrets to GitHub.

Use environment variables for:

```text
Database credentials
Backend secrets
API configuration
Deployment configuration
```

Recommended `.gitignore` entries:

```gitignore
.env
.env.*
venv/
__pycache__/
*.pyc
node_modules/
```

Model files and datasets should also be reviewed before publishing to ensure that their licensing permits redistribution.

---

# Limitations

The current system has several important limitations:

* The TFLite vision model currently supports only the classes represented by its deployed classifier: **FMD, healthy, and LSD**.
* Image predictions depend on image quality, lesion visibility, and similarity between real-world cases and training data.
* The clinical model is limited by the features and disease classes represented in its training artifact.
* Model disagreement indicates conflicting evidence and does not establish true co-infection.
* The NADRES model requires compatible disease and district categories.
* Reverse geocoding can fail or produce an unsupported district.
* Weather is currently contextual and does not influence the NADRES ML prediction.
* The local surveillance-density score is a heuristic rather than a calibrated probability.
* The final risk score is an operational surveillance score and should not be interpreted as the probability that an outbreak will occur.
* AI output should be verified by veterinary professionals before consequential intervention.

---

# Future Scope

Potential extensions include:

* Expansion of the TFLite classifier to additional disease classes
* More livestock species
* Larger real-world veterinary datasets
* Improved lesion detection and segmentation
* Temporal outbreak forecasting
* Village/block/district surveillance dashboards
* Historical outbreak visualization
* Real-time alerts
* More regional languages
* Government animal-health system integration
* Improved offline inference
* Continuous model evaluation and retraining
* Epidemiological trend analysis
* Population-level livestock risk mapping

---

# Project Objective

The core objective of SIH128 is to connect **individual-animal assessment with population-level surveillance**.

```text
                 Individual Animal
                        │
           ┌────────────┴────────────┐
           ▼                         ▼
     Clinical Symptoms            Image
           │                         │
           ▼                         ▼
     Random Forest               TFLite
           │                         │
           └────────────┬────────────┘
                        ▼
                 Multimodal Fusion
                        │
                        ▼
              Disease + Urgency
                        │
                        ▼
                Geospatial Trigger
                        │
                        ▼
             NADRES + Local Cases
                        │
                        ▼
                 Risk Assessment
                        │
                        ▼
              Epidemiological View
```

The platform therefore moves from:

**animal-level clinical assessment → disease-risk assessment → geographical surveillance**

within a single integrated workflow.

---

# Disclaimer

This project is intended for **research, demonstration, livestock surveillance, and clinical decision-support purposes**.

The system does not replace qualified veterinary diagnosis. Predicted diseases, confidence scores, urgency levels, and geospatial risk scores should be interpreted as decision-support outputs and validated through appropriate veterinary and animal-health procedures.

---

