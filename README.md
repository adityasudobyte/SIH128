# Multimodal Livestock Disease Surveillance System (SIH128)

An AI-powered epidemiological surveillance and clinical decision-support system designed for early detection, triage, and tracking of livestock diseases (such as Foot-and-Mouth Disease, Lumpy Skin Disease, Anthrax, Blackleg, and Pneumonia). The platform fuses multimodal computer vision lesion triage, structured clinical symptom inference, and geospatial risk mapping into an integrated diagnostic pipeline.

---

## System Architecture

* **Web Backend (API Gateway & Core Logic)**: Node.js (Express), `mlService.js` integration engine with fallback triage algorithms.
* **ML Microservice**: FastAPI (Python 3.9.18), Uvicorn, Pydantic, Scikit-learn, Joblib.
* **AI/Computer Vision Engines**:
  * **Primary**: Google Gemini Multimodal Vision API (`gemini-3.6-flash`) via `google-generativeai` SDK.
  * **Secondary Fallback**: Roboflow Inference API for computer vision fallback.
* **Clinical Symptom Engine**: Random Forest Classifier + Urgency Triage & Co-infection fusion pipeline.
* **Frontend**: React (Vite) Progressive Web App (PWA) with offline capabilities.

---

## Project Structure

```text
LiveStock/
├── ml_service/
│   ├── api/
│   │   └── main.py              # FastAPI endpoints (/predict-image, /analyze-symptoms, /health)
│   ├── ml_models/
│   │   ├── live_models.pkl      # Serialized Random Forest disease & urgency models
│   │   ├── geo_risk_model.pkl   # Geospatial risk clustering artifacts
│   │   └── animal_disease_dataset.csv
│   ├── .env                     # ML Microservice secrets (GOOGLE_API_KEY, ROBOFLOW_API_KEY)
│   ├── .python-version          # Pinned Python version (3.9.18) for Render
│   └── requirements.txt         # Pinned Python ML dependencies
├── Backend/                     # Node.js backend & API gateway
│   ├── config/                  # DB connection and environment config
│   ├── controllers/             # Request handlers and business logic
│   ├── middleware/              # Auth, validation, and error middlewares
│   ├── models/                  # Database schemas / ORM models
│   ├── routes/                  # Express route definitions
│   ├── services/
│   │   └── mlService.js         # ML pipeline coordinator & Node fallback urgency engine
│   ├── .env                     # Backend secrets (PORT, ML_SERVICE_URL, DB URI, etc.)
│   ├── .gitignore
│   ├── package.json
│   └── server.js                # Express app entry point
├── Frontend/                    # Vite + React PWA interface
├── .gitignore                   # Root ignore rules
└── README.md                    # Project documentation
```
---

## Getting Started

### Prerequisites

* Python 3.9.18
* Node.js (v18+) & npm
* Google Gemini API Key (Google AI Studio)
* Roboflow API Key (Fallback inference)

---

### 1. ML Microservice Setup (Python)

1. **Navigate to the `ml_service` directory:**

```bash
cd ml_service

```

2. **Set up and activate virtual environment:**

* **Windows (PowerShell):**

```powershell
python -m venv venv
.\venv\Scripts\activate

```

* **Linux / macOS:**

```bash
python3 -m venv venv
source venv/bin/activate

```

3. **Install dependencies:**

```bash
pip install -r requirements.txt

```

4. **Configure environment variables:**

Create a `.env` file inside `ml_service/`:

```env
GOOGLE_API_KEY=your_gemini_api_key_here
ROBOFLOW_API_KEY=your_roboflow_api_key_here
PORT=8000

```

5. **Start the FastAPI Microservice:**

```bash
uvicorn api.main:app --reload

```

* Swagger API Documentation: `http://127.0.0.1:8000/docs`
* Health Check: `http://127.0.0.1:8000/health`

---

### 2. Node.js Backend Setup

1. **Navigate to the `Backend` directory:**

```bash
cd ../Backend

```

2. **Install dependencies:**

```bash
npm install

```

3. **Configure environment variables:**

Create a `.env` file inside `Backend/`:

```env
PORT=5000
ML_SERVICE_URL=[http://127.0.0.1:8000](http://127.0.0.1:8000)

```

4. **Start the Node server:**

```bash
npm run dev
# or
node server.js

```

---

### 3. Frontend Setup

1. **Navigate to the `Frontend` directory:**

```bash
cd ../Frontend

```

2. **Install dependencies and start development server:**

```bash
npm install
npm run dev

```

* Application UI: `http://localhost:5173`

---

## Core ML Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Lightweight service ping and status check. |
| `POST` | `/predict-image` | Multimodal visual classification using Gemini Flash (with automated Roboflow failover). |
| `POST` | `/analyze-symptoms` | Random Forest clinical feature evaluation, co-infection analysis, and urgency classification. |
| `POST` | `/outbreak-risk` | Geospatial epidemiological risk scoring using `geo_risk_model.pkl` (evaluates location, environmental factors, and regional cluster density). |

---

## End-to-End Diagnostic Pipeline & Data Flow

```
[ Farmer Device (React PWA) ]
     │
     │ 1. Form Data (Symptoms, Species, Age, GPS) + Photo File
     ▼
[ Node.js Backend API Gateway ]
     │
     │ 2. Extracts Image -> Calls Python POST /predict-image
     ▼
[ Python FastAPI Microservice ]
     │ ──> Primary: Google Gemini 3.6 Flash (Vision)
     │ ──> Fallback: Roboflow Inference API
     │ <── Returns: { predicted_disease: "foot_and_mouth", confidence: 0.95 }
     ▼
[ Node.js Backend (mlService.js) ]
     │
     │ 3. Injects "foot_and_mouth" into `vision_prediction`
     │ 4. Forwards Form Data + `vision_prediction` -> Python POST /analyze-symptoms
     ▼
[ Python FastAPI Microservice ]
     │ ──> Normalizes 15 symptom flags into DataFrame
     │ ──> Runs Random Forest Classifier (live_models.pkl)
     │ ──> Applies Co-infection & Urgency Fusion logic
     │ <── Returns: Primary Diagnosis, Co-infection, Urgency, Multilingual Advisory
     ▼
[ Node.js Backend ]
     │ ──> (If geospatial threshold met: calls POST /assess-outbreak-risk)
     │ ──> Saves record to PostgreSQL DB
     │ ──> Prepares final unified response
     ▼
[ Farmer Device (Screen Output) ]
  • Predicted Disease & Confidence
  • Urgency Level (Color-coded: Low / Medium / High / Critical)
  • Co-infection Warnings (if present)
  • Multilingual Advisory (English / Hindi / Marathi)
```

### Flow Breakdown

1. **Input Submission (Farmer UI)**: 
   The farmer inputs animal metadata, selects checklist symptoms, attaches GPS coordinates, and uploads an image of the lesion/afflicted area.
2. **Visual Triage (`POST /predict-image`)**: 
   Node.js intercepts the image buffer and calls the FastAPI vision engine. Gemini 3.6 Flash classifies the image (falling back to Roboflow if unavailable) and returns a detected disease label.
3. **Syndromic & Co-Infection Fusion (`POST /analyze-symptoms`)**: 
   Node.js injects the image diagnosis into `vision_prediction` along with the 15 symptom flags. The Scikit-learn Random Forest model calculates probabilities, identifies primary vs. secondary co-infections, and generates localized advisories (EN/HI/MR).
4. **Geospatial Outbreak Evaluation (`POST /assess-outbreak-risk`)**: 
   If `geospatial_trigger_required: true` is returned, the Node.js backend conditionally triggers the geospatial risk model (`geo_risk_model.pkl`) using coordinates and regional data.
5. **Persistence & Client Output**: 
   The final synthesized medical report is committed to PostgreSQL, and the structured diagnosis, urgency badge, and advisories are rendered back to the farmer.
