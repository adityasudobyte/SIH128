
# Multimodal Livestock Disease Surveillance System (SIH128)

An AI-powered epidemiological surveillance and decision-support system designed for early detection, triage, and tracking of livestock diseases (such as Lumpy Skin Disease). The platform combines visual image analysis, structured clinical symptom triage, and automated outbreak reporting.

---

## System Architecture

* **Backend**: FastAPI (Python 3.9+), SQLAlchemy, Pydantic, Uvicorn
* **Database**: PostgreSQL with PostGIS support
* **AI/ML Engine**: MobileNetV2 (TFLite / PyTorch) for image-based lesion triage
* **Frontend**: React (Vite) Progressive Web App (PWA) with offline capabilities

---

## Project Structure

```text
LiveStock/
├── backend/
│   ├── api/
│   │   └── main.py              # FastAPI endpoints & route definitions
│   ├── core/
│   │   ├── database.py          # SQLAlchemy engine & session management
│   │   └── config.py            # Environment configurations
│   ├── models/                  # Database schema definitions
│   ├── services/                # Business logic & ML inference pipelines
│   ├── .env.example             # Template for local environment variables
│   └── requirements.txt         # Pinned backend dependencies
├── frontend/                    # Vite + React PWA interface
├── .gitignore                   # Repository ignore rules
└── README.md                    # Project documentation
```
---

## Getting Started

### Prerequisites

* Python 3.9 or higher
* Node.js (v18+) & npm
* PostgreSQL (v15+)

---

### 1. Backend Setup

1. **Navigate to the backend directory:**

```bash
cd backend

```

2. **Set up the virtual environment:**

* Create the environment (first-time setup only):

```bash
python -m venv venv

```

* Activate the virtual environment:
* **Windows (PowerShell):**


```powershell
.\venv\Scripts\activate

```


* **Linux / macOS:**


```bash
source venv/bin/activate

```



3. **Install dependencies:**

```bash
pip install -r requirements.txt

```

4. **Configure environment variables:**

* Copy the template:
* **Windows (PowerShell):** `copy .env.example .env`
* **Linux / macOS:** `cp .env.example .env`


* Open `.env` and configure your database credentials:

```env
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/livestock_db

```

5. **Initialize Database:**

* Open pgAdmin or PostgreSQL CLI.
* Create a database named `livestock_db`.

6. **Start the FastAPI server:**

```bash
uvicorn api.main:app --reload

```

7. **Verify API status:**

* API Server: http://127.0.0.1:8000
* Interactive Swagger UI: http://127.0.0.1:8000/docs
* Alternative Redoc UI: http://127.0.0.1:8000/redoc

---

### 2. Frontend Setup

1. **Navigate to the frontend directory:**

```bash
cd ../frontend

```

2. **Install dependencies:**

```bash
npm install

```

3. **Start the development server:**

```bash
npm run dev

```

4. **Access the application:**

* Open your browser at http://localhost:5173

---

## API Endpoints (Core)

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | /health | System health check and database connectivity |
| POST | /api/v1/triage | Submit symptoms and image for disease triage |
| GET | /api/v1/reports | Fetch disease surveillance and cluster reports |
| POST | /api/v1/reports | Submit a verified field outbreak report |

---

## Collaboration Workflow

1. Always pull latest updates before working:

```bash
git pull origin main

```

2. Never commit `.env` or `venv/` directories.
3. If new Python packages are installed, update dependencies before pushing:

```bash
pip freeze > requirements.txt

```