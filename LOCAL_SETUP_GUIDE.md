# Local Setup & Developer Onboarding Guide

This guide walks you through setting up and running **PashuRaksha** on your local machine (Windows, macOS, or Linux).

---

## 1. Prerequisites (Software to Install)

Make sure you have the following installed on your machine:

1. **Git**: [https://git-scm.com/downloads](https://git-scm.com/downloads)
2. **Node.js (LTS v18 or v20+)**: [https://nodejs.org/](https://nodejs.org/) *(includes `npm`)*
3. **Python (3.10 to 3.12)** *(Optional: only needed if you want to run the ML service locally)*: [https://www.python.org/downloads/](https://www.python.org/downloads/) *(On Windows, make sure to check **"Add Python to PATH"**)*.

---

## 2. Clone the Repository

Open Terminal or PowerShell:

```bash
git clone https://github.com/adityasudobyte/SIH128.git
cd SIH128
```

---

## 3. Quick Start: Running Frontend & Backend

By default, the backend can connect to the shared cloud database (Neon PostgreSQL) and the deployed ML microservice, so you **do not** need to install PostgreSQL or TensorFlow locally to get started.

### Terminal 1: Run Frontend (React + Vite)

```bash
cd frontend

# Copy local environment file
# On Windows (PowerShell):
Copy-Item .env.example .env.local
# On Mac/Linux:
# cp .env.example .env.local

# Install dependencies
npm install

# Start Vite dev server
npm run dev
```

The frontend will be available at: **`http://localhost:5173`**

---

### Terminal 2: Run Backend (Node.js + Express)

Open a **new terminal tab/window**:

```bash
cd Backend

# Copy local environment file
# On Windows (PowerShell):
Copy-Item .env.example .env
# On Mac/Linux:
# cp .env.example .env

# Install dependencies
npm install

# Start backend server
npm start
```

Backend will be available at: **`http://localhost:5000`**

> **Note on Database Connection**:
> Open `Backend/.env` and verify that `DATABASE_URL` is set to your PostgreSQL instance or the project's Neon database connection string.

---

## 4. Optional: Running the ML Microservice Locally

If you want to run the FastAPI machine learning service on your own PC instead of using the cloud instance:

Open a **new terminal tab/window**:

```bash
cd ml_service

# Create virtual environment
# Windows (PowerShell):
python -m venv venv
.\venv\Scripts\Activate.ps1

# Mac/Linux:
# python3 -m venv venv
# source venv/bin/activate

# Install requirements
pip install -r requirements.txt

# Start FastAPI server
uvicorn api.main:app --port 8000 --reload
```

Then in `Backend/.env`, update:
```env
ML_SERVICE_URL=http://localhost:8000
```

---

## 5. Port Reference & Architecture

| Component | Default URL / Port | Technology |
| :--- | :--- | :--- |
| **Frontend Portal** | `http://localhost:5173` | React 19, Vite, TailwindCSS, Leaflet |
| **Backend API** | `http://localhost:5000` | Node.js, Express, PostgreSQL / PostGIS |
| **ML Microservice** | `http://localhost:8000` | Python FastAPI, Random Forest, TFLite |

---

## 6. Troubleshooting

- **Port 5000 already in use**: Change `PORT=5001` in `Backend/.env` and update `VITE_API_BASE_URL=http://localhost:5001` in `frontend/.env.local`.
- **PowerShell script execution policy**: If `Activate.ps1` gives an execution error, run:
  ```powershell
  Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
  ```
- **Offline / ML Fallback**: If the ML service is unreachable, the Backend automatically triggers the clinical syndromic fallback rule engine so report submissions never fail.
