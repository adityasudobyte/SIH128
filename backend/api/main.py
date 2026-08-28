import os
import json
import shutil
from fastapi import FastAPI, UploadFile, File, Form, Depends, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

# Local project imports
from models.models import Base, HealthReport
from core.database import engine, get_db
from ml_engine.triage import calculate_triage_score

# Generate database tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Livestock Surveillance Multimodal API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

os.makedirs("uploads", exist_ok=True)

def process_visual_evidence(report_id: int, image_path: str, db: Session):
    # TODO: Load .tflite MobileNetV2 model and run CPU inference
    # TODO: Update HealthReport with visual_finding and confidence
    # TODO: Trigger triage score recalculation and DBSCAN clustering
    pass

@app.post("/reports")
async def create_report(
    background_tasks: BackgroundTasks,
    species: str = Form("Cattle"),
    affected_count: int = Form(1),
    mortality_count: int = Form(0),
    duration_days: str = Form("Today"),
    symptoms_list: str = Form("[]"),
    voice_transcript: str = Form(""),
    latitude: float = Form(18.5204),
    longitude: float = Form(73.8567),
    image: UploadFile = File(None),
    db: Session = Depends(get_db)
):
    # Parse symptom payload
    parsed_symptoms = json.loads(symptoms_list) if isinstance(symptoms_list, str) else symptoms_list

    # Create the pending report immediately
    new_report = HealthReport(
        species=species,
        affected_count=affected_count,
        mortality_count=mortality_count,
        duration_days=duration_days,
        symptoms_list=parsed_symptoms,
        voice_transcript=voice_transcript,
        status="PROCESSING"
    )
    db.add(new_report)
    db.commit()
    db.refresh(new_report)

    if image:
        image_path = f"uploads/{new_report.report_id}_{image.filename}"
        with open(image_path, "wb") as buffer:
            shutil.copyfileobj(image.file, buffer)
        
        # Offload CPU-intensive inference to background task
        background_tasks.add_task(process_visual_evidence, new_report.report_id, image_path, db)

    return {
        "status": "Report received",
        "case_id": new_report.report_id,
        "message": "Analyzing visual evidence and historical risk factors..."
    }

@app.get("/cases")
def list_cases(db: Session = Depends(get_db)):
    return db.query(HealthReport).order_by(HealthReport.risk_score.desc()).all()