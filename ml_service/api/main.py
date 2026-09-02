import os
import psutil
import io
import joblib
import numpy as np
import pandas as pd
import requests
from PIL import Image
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional

# Import Google GenAI SDK for free multimodal fallback/primary inference
import google.generativeai as genai
# Import TFLite runtime with a TensorFlow fallback for local Windows development
try:
    # 1. Render will use this (Linux, lightweight, prevents OOM)
    import tflite_runtime.interpreter as tflite  # pyright: ignore[reportMissingImports]
except ImportError:
    # 2. Your local Windows PC will fallback to this if tflite-runtime isn't installed
    from tensorflow import lite as tflite

# Explicitly load .env from the parent directory
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", ".env"))

# Configure Google GenAI if key is present
google_api_key = os.getenv("GOOGLE_API_KEY")
if google_api_key:
    genai.configure(api_key=google_api_key)

app = FastAPI(title="LiveStock ML Microservice")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load Core Symptom Model
MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "ml_models", "live_models.pkl")
model_artifact = joblib.load(MODEL_PATH) if os.path.exists(MODEL_PATH) else None

# Load Geospatial Weather Model
GEO_MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "ml_models", "geo_risk_model.pkl")
geo_model_artifact = joblib.load(GEO_MODEL_PATH) if os.path.exists(GEO_MODEL_PATH) else None

# Load Vision Model (TFLite)
VISION_MODEL_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "ml_models", "vision_model_fp16.tflite"))
vision_interpreter = None

if os.path.exists(VISION_MODEL_PATH):
    # 1. Read the file directly into Python memory first
    with open(VISION_MODEL_PATH, "rb") as f:
        model_data = f.read()
    
    # 2. Pass the binary data directly instead of the file path
    vision_interpreter = tflite.Interpreter(model_content=model_data)
    vision_interpreter.allocate_tensors()

    VISION_INPUT_DETAILS = vision_interpreter.get_input_details()
    VISION_OUTPUT_DETAILS = vision_interpreter.get_output_details()

# Roboflow Configuration (Fallback)
ROBOFLOW_MODEL_ID = "bovine-disease-detection-combined/1"


# -----------------
# Pydantic Schemas
# -----------------
class SymptomReport(BaseModel):
    species: str
    temperature: float = 102.0
    fever: bool = False
    mouth_blisters: bool = False
    hoof_blisters: bool = False
    lameness: bool = False
    skin_nodules: bool = False
    swelling: bool = False
    breathing_issues: bool = False
    reduced_feed: bool = False
    lethargy: bool = False
    salivation: bool = False
    nasal_discharge: bool = False
    eye_discharge: bool = False
    diarrhea: bool = False
    coughing: bool = False
    milk_drop: bool = False
    vision_prediction: Optional[str] = None
    days_since_onset: int = 1

class FarmerReport(SymptomReport):
    age_years: int = 1
    vaccination_status: str = "Unknown"
    lat: float = 0.0
    lng: float = 0.0
    village: Optional[str] = None
    taluka: Optional[str] = None
    district: Optional[str] = None

class RiskRequest(BaseModel):
    latitude: float
    longitude: float
    disease: str
    local_cases_reported: int

class AdvisoryRequest(BaseModel):
    predicted_disease: str
    urgency_level: str

class AdvisoryResponse(BaseModel):
    disease: str
    urgency: str
    advisories: dict


# -----------------
# SOP / Knowledge Base
# -----------------
DISEASE_SOPS = {
    "foot_and_mouth": {
        "en": "Isolate the animal immediately. Wash blisters with 1% potassium permanganate solution. Do not consume raw milk.",
        "hi": "जानवर को तुरंत अलग करें। छालों को 1% पोटेशियम परमैंगनेट के घोल से धोएं। कच्चे दूध का सेवन न करें।",
        "mr": "जनावराला त्वरित वेगळे करा. फोड १% पोटॅशियम परमॅंगनेटच्या द्रावने धुवा. कच्चे दूध पिऊ नका."
    },
    "lumpy_virus": {
        "en": "Separate infected cattle. Control mosquitoes and ticks in the shed. Apply antiseptic ointment on open skin nodules.",
        "hi": "संक्रमित मवेशियों को अलग करें। शेड में मच्छरों और पिस्सू को नियंत्रित करें। त्वचा की गांठों पर एंटीसेप्टिक मलहम लगाएं।",
        "mr": "बाधित गुरांना वेगळे करा. गोठ्यात डास आणि गोचीड नियंत्रित करा. उघड्या जखमांवर जंतुनाशक मलम लावा."
    },
    "anthrax": {
        "en": "CRITICAL: Do not open the carcass. Inform veterinary authorities immediately. Disinfect the area with 10% formalin.",
        "hi": "महत्वपूर्ण: मृत शरीर को न चीरें। पशु चिकित्सा अधिकारियों को तुरंत सूचित करें। क्षेत्र को 10% फॉर्मेलिन से कीटाणुरहित करें।",
        "mr": "अत्यंत महत्त्वाचे: मृतदेह कापू नका. पशुवैद्यकीय अधिकाऱ्यांना त्वरित कळवा. परिसर १०% फॉर्मेलिनने निर्जंतुक करा."
    },
    "blackleg": {
        "en": "Administer broad-spectrum antibiotics under veterinary guidance. Burn or bury infected carcasses deeply with quicklime.",
        "hi": "पशु चिकित्सक के मार्गदर्शन में एंटीबायोटिक्स दें। संक्रमित शवों को चूने के साथ गहराई में जलाएं या दफनाएं।",
        "mr": "पशुवैद्यांच्या सल्ल्याने अँटीबायोटिक्स द्या. प्रादुर्भाव झालेले मृतदेह चुन्यासोबत खोल खड्ड्यात पुरा किंवा जाळून टाका."
    },
    "pneumonia": {
        "en": "Keep the animal in a warm, dry, and well-ventilated space. Avoid transport stress. Consult a vet for antibiotics.",
        "hi": "जानवर को गर्म, सूखे और हवादार स्थान पर रखें। परिवहन के तनाव से बचें। एंटीबायोटिक्स के लिए पशु चिकित्सक से सलाह लें।",
        "mr": "जनावराला उबदार, कोरड्या आणि हवेशीर जागी ठेवा. प्रवासाचा ताण टाळा. अँटीबायोटिक्ससाठी पशुवैद्यांचा सल्ला घ्या."
    },
    "unknown": {
        "en": "Isolate the animal and provide clean water. Consult a local veterinarian immediately.",
        "hi": "जानवर को अलग करें और साफ पानी दें। तुरंत स्थानीय पशु चिकित्सक से परामर्श लें।",
        "mr": "जनावराला वेगळे करा आणि स्वच्छ पाणी द्या. त्वरित स्थानिक पशुवैद्यांचा सल्ला घ्या."
    }
}


# -----------------
# API Endpoints
# -----------------
@app.get("/system-status")
def system_status():
    """
    Live RAM monitor to ensure the ML service stays under Render's 512MB limit.
    """
    # 1. Get the RAM consumed specifically by this FastAPI/TFLite Python process
    process = psutil.Process(os.getpid())
    process_ram_mb = process.memory_info().rss / (1024 * 1024)
    
    # 2. Get the total RAM usage of the entire Render container
    system_memory = psutil.virtual_memory()
    total_system_ram_mb = system_memory.total / (1024 * 1024)
    used_system_ram_mb = system_memory.used / (1024 * 1024)
    
    return {
        "status": "online",
        "process_ram_mb": round(process_ram_mb, 2),
        "container_used_ram_mb": round(used_system_ram_mb, 2),
        "container_total_ram_mb": round(total_system_ram_mb, 2),
        "approaching_oom_limit": process_ram_mb > 400  # Flags true if nearing 512MB
    }
@app.get("/health")
def health():
    return {
        "status": "healthy",
        "symptom_model_loaded": model_artifact is not None,
        "geospatial_model_loaded": geo_model_artifact is not None,
        "vision_model_loaded": vision_interpreter is not None
    }


@app.post("/analyze-symptoms")
async def analyze_symptoms(report: FarmerReport):
    if not model_artifact:
        raise HTTPException(status_code=503, detail="Symptom ML model artifact missing.")
        
    disease_clf = model_artifact["disease_model"]
    
    feature_dict = {
        'temperature': [report.temperature if hasattr(report, 'temperature') else 102.0],
        'fever': [int(report.fever)],
        'mouth_blisters': [int(report.mouth_blisters)],
        'hoof_blisters': [int(report.hoof_blisters)],
        'lameness': [int(report.lameness)],
        'salivation': [int(report.salivation)],
        'skin_nodules': [int(report.skin_nodules)],
        'swelling': [int(report.swelling)],
        'nasal_discharge': [int(report.nasal_discharge)],
        'eye_discharge': [int(report.eye_discharge)],
        'diarrhea': [int(report.diarrhea)],
        'coughing': [int(report.coughing)],
        'breathing_issues': [int(report.breathing_issues)],
        'reduced_feed': [int(report.reduced_feed)],
        'lethargy': [int(report.lethargy)],
        'milk_drop': [int(report.milk_drop)],
        'species_buffalo': [1 if report.species.lower() == 'buffalo' else 0],
        'species_cow': [1 if report.species.lower() in ['cow', 'cattle'] else 0],
        'species_goat': [1 if report.species.lower() == 'goat' else 0],
        'species_sheep': [1 if report.species.lower() == 'sheep' else 0],
    }
    feature_df = pd.DataFrame(feature_dict)
    
    if "disease_features" in model_artifact:
        feature_df = feature_df[model_artifact["disease_features"]]
    
    probabilities = disease_clf.predict_proba(feature_df)[0]
    max_prob = float(max(probabilities))
    predicted_class = str(disease_clf.classes_[list(probabilities).index(max_prob)])
    
    if max_prob < 0.65:
        predicted_class = "unknown"
    
    co_infection = None
    if report.vision_prediction and report.vision_prediction not in ["unknown", predicted_class]:
        co_infection = predicted_class 
        predicted_class = report.vision_prediction 
        fusion_confidence = max_prob + 0.20
        max_prob = min(0.96, fusion_confidence)

    urgency = "Medium"
    reasons = []

    if co_infection:
        urgency = "Critical"
        reasons.append(f"Co-infection detected: Primary {predicted_class} with secondary {co_infection}.")
    
    if report.vaccination_status in ["Unvaccinated", "Unsure"]:
        urgency = "High"
        reasons.append("Animal is unvaccinated or status is unknown.")
        
    if report.days_since_onset <= 2 and report.fever:
        urgency = "High"
        reasons.append("Acute sudden onset.")
        
    if report.breathing_issues or report.diarrhea:
        urgency = "Critical"
        reasons.append("Severe systemic symptoms detected. High mortality risk.")

    advisory_data = DISEASE_SOPS.get(predicted_class, DISEASE_SOPS["unknown"]).copy()
    
    if urgency in ["High", "Critical"]:
        urgent_prefix = {
            "en": "URGENT VET VISIT REQUIRED! ",
            "hi": "तत्काल पशु चिकित्सक की आवश्यकता है! ",
            "mr": "तातडीने पशुवैद्यकीय तपासणी आवश्यक! "
        }
        advisory_data = {
            lang: urgent_prefix[lang] + text 
            for lang, text in advisory_data.items()
        }

    return {
        "prediction": {
            "disease": predicted_class,
            "secondary_complication": co_infection,
            "confidence_score": round(max_prob, 2)
        },
        "urgency_assessment": {
            "level": urgency,
            "reasons": reasons,
            "days_active": report.days_since_onset
        },
        "advisory": advisory_data,
        "geospatial_trigger_required": predicted_class in ["foot_and_mouth", "lumpy_virus", "anthrax"]
    }


@app.post("/predict-image")
async def predict_image(file: UploadFile = File(...)):
    """
    Primary Image Classification via local TFLite model.
    External APIs (Gemini/Roboflow) are commented out for local testing.
    """
    image_bytes = await file.read()
    if len(image_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty image file uploaded.")

    if not vision_interpreter:
        raise HTTPException(status_code=503, detail="TFLite vision model missing or failed to load.")

    try:
        # 1. Process image for TFLite
        img = Image.open(io.BytesIO(image_bytes)).convert('RGB')
        img = img.resize((224, 224))
        input_data = np.expand_dims(np.array(img, dtype=np.float32), axis=0)

        # 2. Invoke local model
        vision_interpreter.set_tensor(VISION_INPUT_DETAILS[0]['index'], input_data)
        vision_interpreter.invoke()
        predictions = vision_interpreter.get_tensor(VISION_OUTPUT_DETAILS[0]['index'])[0]

        VISION_CLASSES = ['fmd', 'healthy', 'lsd']
        max_confidence = float(np.max(predictions))
        predicted_class_raw = VISION_CLASSES[np.argmax(predictions)]

        disease_map = {
            "fmd": "foot_and_mouth",
            "lsd": "lumpy_virus",
            "healthy": "healthy"
        }
        predicted_disease = disease_map[predicted_class_raw]
        
        fallback_required = max_confidence < 0.70

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Image processing failed: {str(e)}")

    '''
    # --- FALLBACK ATTEMPT: Google Gemini Vision ---
    if fallback_required:
        try:
            if google_api_key:
                model = genai.GenerativeModel("gemini-1.5-flash")
                prompt = (
                    "Analyze this livestock (bovine) image for signs of disease lesions. "
                    "Classify it strictly into one of these internal keys: 'foot_and_mouth', 'lumpy_virus', 'anthrax', 'blackleg', 'pneumonia', or 'unknown'. "
                    "Respond in exact JSON format: {\"disease\": \"<key>\", \"confidence\": <float_0_to_1>, \"reason\": \"<short note>\"}"
                )
                response = model.generate_content([
                    prompt,
                    {"mime_type": file.content_type or "image/jpeg", "data": image_bytes}
                ])
                # Parsing logic here...
        except Exception as gemini_err:
            print(f"Gemini vision call failed: {gemini_err}")

    # --- TERTIARY ATTEMPT: Roboflow Cloud API ---
    if fallback_required:
        try:
            # Roboflow inference logic here...
            pass
        except Exception as rf_err:
            print(f"Roboflow fallback also failed: {rf_err}")
    '''

    return {
        "status": "success",
        "engine": "tflite-local",
        "filename": file.filename,
        "predicted_disease": "unknown" if fallback_required else predicted_disease,
        "confidence": round(max_confidence, 2),
        "fallback_required": fallback_required,
        "message": "Confidence below 70%. Frontend should prompt fallback or trigger Gemini API." if fallback_required else "High confidence prediction from TFLite."
    }


@app.post("/outbreak-risk")
async def calculate_outbreak_risk(payload: RiskRequest):
    if not geo_model_artifact:
        raise HTTPException(status_code=503, detail="Environmental ML model missing.")
        
    try:
        weather_url = f"https://api.open-meteo.com/v1/forecast?latitude={payload.latitude}&longitude={payload.longitude}&current=temperature_2m,relative_humidity_2m,precipitation"
        try:
            response = requests.get(weather_url, timeout=5)
            data = response.json()
            current_weather = data.get("current", {})
            temp = current_weather.get("temperature_2m", 30.0)
            humidity = current_weather.get("relative_humidity_2m", 60.0)
            rainfall = current_weather.get("precipitation", 0.0)
        except Exception:
            temp, humidity, rainfall = 30.0, 60.0, 0.0
            
        rf_env = geo_model_artifact["risk_model"]
        disease_map = geo_model_artifact["disease_map"]
        disease_code = disease_map.get(payload.disease.lower(), 1)
        
        input_data = pd.DataFrame([{
            'disease_code': disease_code,
            'temp': temp,
            'humidity': humidity,
            'rainfall': rainfall
        }])
        
        env_prob = rf_env.predict_proba(input_data)[0][1]
        environmental_score = int(env_prob * 100)
        
        surveillance_score = min(int((payload.local_cases_reported / 20.0) * 100), 100)
        final_risk_score = int((surveillance_score * 0.6) + (environmental_score * 0.4))
        
        if final_risk_score >= 75:
            zone = "Red"
            radius_km = 10
            action = "Immediate state-level quarantine. Cluster detected with highly favorable environmental conditions."
        elif final_risk_score >= 50:
            zone = "Orange"
            radius_km = 5
            action = "Initiate ring vaccination. Elevated case density and environmental risk."
        elif final_risk_score >= 25:
            zone = "Yellow"
            radius_km = 2
            action = "Monitor herds closely. Environment is viable for spread."
        else:
            zone = "Green"
            radius_km = 0
            action = "Standard biosecurity. Low risk of widespread environmental transmission."
            
        return {
            "geospatial_data": {"lat": payload.latitude, "lng": payload.longitude},
            "live_weather": {"temperature": f"{temp}°C", "humidity": f"{humidity}%", "rainfall": f"{rainfall}mm"},
            "disease_context": payload.disease,
            "engine_breakdown": {
                "environmental_ml_score": environmental_score,
                "surveillance_density_score": surveillance_score
            },
            "metrics": {
                "final_risk_score": final_risk_score,
                "risk_zone": zone,
                "containment_radius_km": radius_km
            },
            "advisory": action
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/advisory", response_model=AdvisoryResponse)
async def generate_advisory(payload: AdvisoryRequest):
    disease_key = payload.predicted_disease.lower()
    
    if disease_key not in DISEASE_SOPS:
        disease_key = "unknown"
        
    advisory_data = DISEASE_SOPS[disease_key].copy()
    
    if payload.urgency_level.lower() in ["high", "critical"]:
        urgent_prefix = {
            "en": "URGENT VET VISIT REQUIRED! ",
            "hi": "तत्काल पशु चिकित्सक की आवश्यकता है! ",
            "mr": "तातडीने पशुवैद्यकीय तपासणी आवश्यक! "
        }
        advisory_data = {
            lang: urgent_prefix[lang] + text 
            for lang, text in advisory_data.items()
        }

    return {
        "disease": payload.predicted_disease,
        "urgency": payload.urgency_level,
        "advisories": advisory_data
    }

@app.get("/")
def root():
    return {
        "status": "online",
        "service": "LiveStock ML Microservice",
        "docs_url": "/docs"
    }