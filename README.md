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

## Diagnostic Pipeline Flow

1. **Lesion Image Upload**: The client sends livestock lesion imagery to Node.js, which proxies it to FastAPI `/predict-image`.
2. **Visual Classification**: The image is analyzed by Gemini Vision (`gemini-3.6-flash`). If rate-limited (HTTP 429) or unavailable, it automatically diverts to the Roboflow vision pipeline.
3. **Co-infection Fusion**: The resulting `predicted_disease` is injected into `vision_prediction` alongside the checklist symptoms and forwarded to `/analyze-symptoms`.
4. **Clinical Triage**: The Scikit-learn model evaluates clinical risk, resolves secondary co-infections, and returns multilingual advisory guidance and urgency triage.
5. **Geospatial Outbreak Risk Assessment**: When syndromic thresholds or alert criteria are triggered, the `/assess-outbreak-risk` endpoint processes regional coordinates, environmental factors, and historical cluster data via `geo_risk_model.pkl` to compute village/district-level outbreak vulnerability.
6. **Node Failover**: If the Python service experiences cold start or downtime, `mlService.js` defaults gracefully to an authoritative, rule-based urgency calculator (`calculateNodeUrgency`).
