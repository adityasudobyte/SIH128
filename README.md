# Multimodal Livestock Disease Surveillance System

A decision-support system integrating visual evidence, symptom triage, and epidemiological surveillance for early disease outbreak detection.

## Quickstart Setup

### Backend Setup
1. Navigate to backend:
   ```bash
   cd backend
   python -m venv venv
   # Windows:
   .\venv\Scripts\activate
   # Linux/Mac:
   source venv/bin/activate
Install dependencies:

Bash
pip install -r requirements.txt
Configure environment:

Copy .env.example to .env

Update DATABASE_URL with your local PostgreSQL credentials.

Run FastAPI Server:

Bash
uvicorn api.main:app --reload
API Documentation: http://127.0.0.1:8000/docs

Frontend Setup
Navigate to frontend:

Bash
cd frontend
npm install
npm run dev

---

### 4. Safety Checklist Before Running `git push`

Run `git status` in your terminal and verify:

* [ ] `.env` is **not** listed under untracked/staged files.
* [ ] `backend/venv/` and `frontend/node_modules/` are **not** listed.
* [ ] `.gitignore`, `.env.example`, `requirements.txt`, and `README.md` **are** staged and ready