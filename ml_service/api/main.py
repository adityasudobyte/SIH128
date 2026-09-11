import os
import psutil
import io
import gc
import joblib
import numpy as np
import pandas as pd
import requests
from PIL import Image
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Tuple

# 1. Block TF from claiming excess CPU memory threads
os.environ["TF_NUM_INTEROP_THREADS"] = "1"
os.environ["TF_NUM_INTRAOP_THREADS"] = "1"

# 2. Import only the lightweight inference engine
try:
    # 1. Render will use this (Linux, lightweight, prevents OOM)
    import tflite_runtime.interpreter as tflite  # pyright: ignore[reportMissingImports]
except ImportError:
    # 2. Your local Windows PC will fallback to this if tflite-runtime isn't installed
    from tensorflow import lite as tflite

# Explicitly load .env from the parent directory
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", ".env"))

app = FastAPI(title="LiveStock ML Microservice")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Load Core Symptom Model
MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "ml_models", "live_models_calibrated.pkl")
model_artifact = joblib.load(MODEL_PATH) if os.path.exists(MODEL_PATH) else None

# Load NADRES Historical Geospatial Risk Model
GEO_MODEL_PATH = os.path.join(os.path.dirname(__file__), "..", "ml_models", "geo_risk_model.pkl")
geo_model_artifact = joblib.load(GEO_MODEL_PATH) if os.path.exists(GEO_MODEL_PATH) else None


def _validate_geo_artifact(artifact):
    """
    Validate the deployable NADRES artifact without changing the existing
    inference contract.
    """
    if artifact is None:
        return False, "artifact_missing"

    if not isinstance(artifact, dict):
        return False, "artifact_not_a_dictionary"

    if artifact.get("risk_model") is None:
        return False, "risk_model_missing"

    features = artifact.get("features")
    if not features:
        return False, "feature_schema_missing"

    required = {"disease_name", "district_name"}
    if not required.issubset(set(features)):
        return False, "required_features_missing"

    if "risk_threshold" not in artifact:
        return False, "risk_threshold_missing"

    districts = artifact.get("training_scope", {}).get("districts")
    if not districts:
        return False, "training_districts_missing"

    return True, "valid"


geo_model_valid, geo_model_validation_reason = _validate_geo_artifact(
    geo_model_artifact
)

# Load Vision Model (TFLite)
VISION_MODEL_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "ml_models", "vision_model_v2.tflite"))
vision_interpreter = None

if os.path.exists(VISION_MODEL_PATH):
    # The file is now uncorrupted, so we can safely use the native memory-mapped path reader
    vision_interpreter = tflite.Interpreter(model_path=VISION_MODEL_PATH)
    vision_interpreter.allocate_tensors()

    VISION_INPUT_DETAILS = vision_interpreter.get_input_details()
    VISION_OUTPUT_DETAILS = vision_interpreter.get_output_details()

# Roboflow Configuration (Fallback)
ROBOFLOW_MODEL_ID = "bovine-disease-detection-combined/1"


# -----------------
# Pydantic Schemas
# -----------------
class SymptomReport(BaseModel):
    # The frontend does NOT collect numeric temperature. It only asks whether
    # fever is present. The clinical model therefore uses fever directly.
    species: str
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
    vision_confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    days_since_onset: int = Field(default=1, ge=0)

class FarmerReport(SymptomReport):
    age_years: int = Field(default=1, ge=0)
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
    local_cases_reported: int = Field(default=0, ge=0)
    # Preferred: send the district selected/known by the frontend.
    # If omitted, /outbreak-risk attempts coordinate-based district resolution.
    district: Optional[str] = None

class AdvisoryRequest(BaseModel):
    predicted_disease: str
    urgency_level: str

class AdvisoryResponse(BaseModel):
    disease: str
    urgency: str
    advisories: dict


# -----------------
# Geospatial helpers
# -----------------

def _normalise_lookup_text(value: Optional[str]) -> str:
    """Normalize district/disease strings for case-insensitive matching."""
    if value is None:
        return ""
    text = str(value).strip().lower()
    return " ".join(text.replace("-", " ").split())


def _artifact_districts() -> List[str]:
    """Return the exact district categories supported by the trained NADRES artifact."""
    if not geo_model_artifact:
        return []
    districts = geo_model_artifact.get("training_scope", {}).get("districts", [])
    return [str(d).strip() for d in districts if str(d).strip()]


def _canonical_district_name(candidate: Optional[str]) -> Optional[str]:
    """Map a supplied/geocoded district to an exact trained NADRES category."""
    if not candidate:
        return None

    supported = _artifact_districts()
    if not supported:
        return None

    normalized = _normalise_lookup_text(candidate)
    exact = {_normalise_lookup_text(d): d for d in supported}
    if normalized in exact:
        return exact[normalized]

    # Common naming variants returned by geocoders/frontend forms.
    aliases = {
        "mysuru": "Mysore",
        "belagavi": "Belgaum",
        "vijayapura": "Vijayapura",
        "tumakuru": "Tumkur",
        "kalaburagi": "Gulbarga",
        "ballari": "Bellary",
        "shivamogga": "Shimoga",
        "bengaluru": "Bangalore",
        "bengaluru urban": "Bangalore",
    }
    alias_target = aliases.get(normalized)
    if alias_target and _normalise_lookup_text(alias_target) in exact:
        return exact[_normalise_lookup_text(alias_target)]

    # Conservative containment matching for labels such as "Mysore district".
    for district in supported:
        district_norm = _normalise_lookup_text(district)
        if district_norm and (district_norm in normalized or normalized in district_norm):
            return district

    return None


def _resolve_district_from_coordinates(latitude: float, longitude: float) -> Tuple[Optional[str], str]:
    """
    Resolve district from coordinates only when the caller did not provide one.

    Nominatim is used as a best-effort reverse geocoder. The result is always
    checked against the exact district categories present in the NADRES artifact.
    Failure never fabricates a district; it simply leaves the NADRES ML component
    unavailable.
    """
    try:
        response = requests.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={
                "lat": latitude,
                "lon": longitude,
                "format": "jsonv2",
                "zoom": 10,
                "addressdetails": 1,
            },
            headers={
                "User-Agent": "LiveStock-Surveillance/1.0 (reverse-geocoding)"
            },
            timeout=3,
        )
        response.raise_for_status()
        payload = response.json()
        address = payload.get("address", {}) or {}

        candidates = [
            address.get("state_district"),
            address.get("county"),
            address.get("district"),
            address.get("city_district"),
        ]
        for candidate in candidates:
            canonical = _canonical_district_name(candidate)
            if canonical:
                return canonical, "coordinate_reverse_geocoding"
    except Exception:
        pass

    return None, "unresolved"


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
    "healthy": {
        "en": "No disease-specific visual pattern was detected. Continue routine observation and biosecurity; consult a veterinarian if symptoms develop.",
        "hi": "कोई स्पष्ट रोग-विशिष्ट दृश्य पैटर्न नहीं मिला। नियमित निगरानी और जैव-सुरक्षा जारी रखें; लक्षण विकसित होने पर पशु चिकित्सक से परामर्श करें।",
        "mr": "रोगाशी संबंधित ठराविक दृश्य लक्षण आढळले नाहीत. नियमित निरीक्षण आणि जैवसुरक्षा सुरू ठेवा; लक्षणे दिसल्यास पशुवैद्यांचा सल्ला घ्या."
    },
    "unknown": {
        "en": "Isolate the animal and provide clean water. Consult a local veterinarian immediately.",
        "hi": "जानवर को अलग करें और साफ पानी दें। तुरंत स्थानीय पशु चिकित्सक से परामर्श लें।",
        "mr": "जनावराला वेगळे करा आणि स्वच्छ पाणी द्या. त्वरित स्थानिक पशुवैद्यांचा सल्ला घ्या."
    }
}


# -----------------
# Clinical input validation / feature helpers
# -----------------
VALID_SPECIES = {"cow", "cattle", "buffalo", "goat", "sheep"}
VALID_VISION_CLASSES = {"foot_and_mouth", "lumpy_virus", "healthy", "unknown"}

CLINICAL_SYMPTOM_FIELDS = [
    "fever",
    "mouth_blisters",
    "hoof_blisters",
    "lameness",
    "skin_nodules",
    "swelling",
    "breathing_issues",
    "reduced_feed",
    "lethargy",
    "salivation",
    "nasal_discharge",
    "eye_discharge",
    "diarrhea",
    "coughing",
    "milk_drop",
]

EXPECTED_CLINICAL_FEATURES = [
    "fever",
    "mouth_blisters",
    "hoof_blisters",
    "lameness",
    "salivation",
    "skin_nodules",
    "swelling",
    "nasal_discharge",
    "eye_discharge",
    "diarrhea",
    "coughing",
    "breathing_issues",
    "reduced_feed",
    "lethargy",
    "milk_drop",
    "species_buffalo",
    "species_cow",
    "species_goat",
    "species_sheep",
]


def _normalise_vision_prediction(value: Optional[str]) -> Optional[str]:
    """Normalize the image-model result; reject placeholder/unknown strings."""
    if not value:
        return None

    key = _normalise_lookup_text(value)
    aliases = {
        "fmd": "foot_and_mouth",
        "foot and mouth": "foot_and_mouth",
        "foot-and-mouth": "foot_and_mouth",
        "foot_and_mouth": "foot_and_mouth",
        "lsd": "lumpy_virus",
        "lumpy skin disease": "lumpy_virus",
        "lumpy virus": "lumpy_virus",
        "lumpy_virus": "lumpy_virus",
        "healthy": "healthy",
        "unknown": "unknown",
    }
    normalized = aliases.get(key)
    return normalized if normalized in VALID_VISION_CLASSES else None


def _count_positive_clinical_symptoms(report: SymptomReport) -> int:
    """Count positive binary clinical observations supplied by the frontend."""
    return sum(1 for field in CLINICAL_SYMPTOM_FIELDS if bool(getattr(report, field)))


def _clinical_model_feature_frame(report: FarmerReport) -> pd.DataFrame:
    """Build the exact 19-feature schema produced by train_model_frontend_fever_only.py."""
    species = report.species.strip().lower()
    feature_dict = {
        "fever": [int(report.fever)],
        "mouth_blisters": [int(report.mouth_blisters)],
        "hoof_blisters": [int(report.hoof_blisters)],
        "lameness": [int(report.lameness)],
        "salivation": [int(report.salivation)],
        "skin_nodules": [int(report.skin_nodules)],
        "swelling": [int(report.swelling)],
        "nasal_discharge": [int(report.nasal_discharge)],
        "eye_discharge": [int(report.eye_discharge)],
        "diarrhea": [int(report.diarrhea)],
        "coughing": [int(report.coughing)],
        "breathing_issues": [int(report.breathing_issues)],
        "reduced_feed": [int(report.reduced_feed)],
        "lethargy": [int(report.lethargy)],
        "milk_drop": [int(report.milk_drop)],
        "species_buffalo": [1 if species == "buffalo" else 0],
        "species_cow": [1 if species in {"cow", "cattle"} else 0],
        "species_goat": [1 if species == "goat" else 0],
        "species_sheep": [1 if species == "sheep" else 0],
    }
    return pd.DataFrame(feature_dict)[EXPECTED_CLINICAL_FEATURES].astype(float)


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
        "geospatial_model_valid": geo_model_valid,
        "geospatial_model_validation": geo_model_validation_reason,
        "vision_model_loaded": vision_interpreter is not None,
        "clinical_input_contract": "fever_boolean_only_v3",
        "clinical_model_feature_schema_valid": (
            bool(model_artifact)
            and model_artifact.get("disease_features") == EXPECTED_CLINICAL_FEATURES
        ),
    }


@app.post("/analyze-symptoms")
async def analyze_symptoms(report: FarmerReport):
    """
    Clinical disease inference using the frontend's actual input contract.

    Important deployment rule:
    - No numeric temperature is accepted or invented.
    - Fever is a direct boolean feature supplied by the frontend.
    - Unsupported species are rejected instead of encoded as all-zero species.
    - If no clinical symptom is selected but a valid image prediction exists,
      the service uses the image result without invoking the clinical RF.
    - If neither clinical nor image evidence exists, the service returns UNKNOWN.
    - The updated clinical model contains an explicit UNKNOWN class for
      insufficient-evidence cases.
    """
    if not model_artifact:
        raise HTTPException(status_code=503, detail="Symptom ML model artifact missing.")

    species = report.species.strip().lower()
    if species not in VALID_SPECIES:
        raise HTTPException(
            status_code=422,
            detail=(
                "Unsupported species. Use one of: cow, cattle, buffalo, goat, sheep."
            ),
        )

    disease_clf = model_artifact.get("disease_model")
    if disease_clf is None:
        raise HTTPException(status_code=503, detail="Clinical disease model is invalid.")

    expected_features = model_artifact.get("disease_features") or []
    if expected_features != EXPECTED_CLINICAL_FEATURES:
        raise HTTPException(
            status_code=503,
            detail=(
                "Clinical model artifact is incompatible with the fever-only frontend "
                "contract. Retrain using train_model_v4c.py."
            ),
        )

    positive_symptoms = _count_positive_clinical_symptoms(report)
    vision_pred = _normalise_vision_prediction(report.vision_prediction)

    # ---------------------------------------------------------
    # INPUT QUALITY GATE
    # ---------------------------------------------------------
    # No clinical symptoms + valid vision result is a legitimate image-only
    # pathway. Do not force the clinical RF to invent a disease.
    if positive_symptoms == 0:
        vaccination_status = report.vaccination_status.strip().lower()

        if vision_pred and vision_pred != "unknown":
            # Image-only cases are triaged from the vision result. Healthy is
            # routine/low urgency; visually suspected high-consequence
            # diseases such as FMD/LSD are high urgency even when no clinical
            # symptoms were entered, because prompt veterinary verification
            # may be required. Unknown vaccination status alone never raises
            # urgency.
            if vision_pred in {"foot_and_mouth", "lumpy_virus", "anthrax"}:
                urgency = "High"
                reasons = [
                    "No positive clinical symptoms were selected; the result is based on the image model only.",
                    "The image model detected a disease-specific pattern associated with a high-consequence livestock disease; prompt veterinary verification is required."
                ]
            elif vision_pred == "healthy":
                urgency = "Low"
                reasons = [
                    "No positive clinical symptoms were selected and the vision model classified the uploaded image as healthy."
                ]
                if vaccination_status in {"unvaccinated", "unsure", "unknown"}:
                    reasons.append(
                        "Vaccination status is unknown or incomplete; update vaccination records during routine follow-up."
                    )
            else:
                urgency = "Medium"
                reasons = [
                    "No positive clinical symptoms were selected; the result is based on the image model only.",
                    "A disease-specific image finding requires veterinary verification."
                ]

            advisory_data = DISEASE_SOPS.get(vision_pred, DISEASE_SOPS["unknown"]).copy()
            if urgency in ["High", "Critical"]:
                urgent_prefix = {
                    "en": "URGENT VET VISIT REQUIRED! ",
                    "hi": "तत्काल पशु चिकित्सक की आवश्यकता है! ",
                    "mr": "तातडीने पशुवैद्यकीय तपासणी आवश्यक! "
                }
                # Keep the healthy advisory non-alarmist even when vaccination
                # status is unknown; urgency is a workflow flag, not a disease claim.
                if vision_pred != "healthy":
                    advisory_data = {
                        lang: urgent_prefix[lang] + text
                        for lang, text in advisory_data.items()
                    }

            return {
                "prediction": {
                    "disease": vision_pred,
                    "secondary_suspected_condition": None,
                    "secondary_complication": None,
                    "confidence_score": round(report.vision_confidence, 2) if report.vision_confidence is not None else None,
                    "acceptance_threshold": round(
                        float(model_artifact.get("optimal_confidence_threshold", 0.94)),
                        2,
                    ),
                    "fusion_status": "vision_only_no_clinical_input",
                    "clinical_input_quality": "insufficient_for_clinical_model",
                    "positive_symptom_count": positive_symptoms,
                    "confidence_source": "vision_model" if report.vision_confidence is not None else "not_supplied",
                },
                "urgency_assessment": {
                    "level": urgency,
                    "reasons": reasons,
                    "days_active": report.days_since_onset,
                },
                "advisory": advisory_data,
                "geospatial_trigger_required": vision_pred in [
                    "foot_and_mouth",
                    "lumpy_virus",
                    "anthrax",
                ],
            }

        # No clinical evidence and no usable image result -> UNKNOWN.
        # Treat this as a routine information gap, not an emergency.
        urgency = "Low"
        reasons = [
            "No positive clinical symptoms were selected and no valid image prediction was supplied."
        ]
        if vaccination_status in {"unvaccinated", "unsure", "unknown"}:
            reasons.append(
                "Vaccination status is unknown or incomplete; update vaccination records during routine follow-up."
            )

        advisory_data = DISEASE_SOPS["unknown"].copy()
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
                "disease": "unknown",
                "secondary_suspected_condition": None,
                "secondary_complication": None,
                "confidence_score": 0.0,
                "acceptance_threshold": round(
                    float(model_artifact.get("optimal_confidence_threshold", 0.94)),
                    2,
                ),
                "fusion_status": "insufficient_clinical_input",
                "clinical_input_quality": "insufficient",
                "positive_symptom_count": positive_symptoms,
                "confidence_source": "none",
            },
            "urgency_assessment": {
                "level": urgency,
                "reasons": reasons,
                "days_active": report.days_since_onset,
            },
            "advisory": advisory_data,
            "geospatial_trigger_required": False,
        }

    # ---------------------------------------------------------
    # CLINICAL MODEL INFERENCE
    # ---------------------------------------------------------
    feature_df = _clinical_model_feature_frame(report)

    # Defensive schema check before predict_proba().
    missing_features = [f for f in EXPECTED_CLINICAL_FEATURES if f not in feature_df.columns]
    if missing_features:
        raise HTTPException(
            status_code=500,
            detail=f"Clinical model feature mismatch. Missing: {missing_features}",
        )

    feature_df = feature_df[EXPECTED_CLINICAL_FEATURES]

    probabilities = disease_clf.predict_proba(feature_df)[0]
    best_index = int(np.argmax(probabilities))
    max_prob = float(probabilities[best_index])
    confidence_threshold = float(
        model_artifact.get("optimal_confidence_threshold", 0.92)
    )

    classes = list(getattr(disease_clf, "classes_", []))
    raw_symptom_class = (
        str(classes[best_index]).strip().lower()
        if classes
        else "unknown"
    )

    # The new clinical model contains an explicit UNKNOWN class.
    # Therefore:
    #   - RF=unknown is an abstention, not a low-confidence disease.
    #   - A valid vision result may still determine the final result.
    #   - If RF predicts a disease, the saved threshold still gates acceptance.
    rf_is_unknown = raw_symptom_class == "unknown"
    rf_disease_accepted = (
        not rf_is_unknown and max_prob >= confidence_threshold
    )

    predicted_class = "unknown"
    secondary_suspected_condition = None
    fusion_status = "clinical_only"

    VISION_PRIORITY_DISEASES = {
        "foot_and_mouth",
        "lumpy_virus",
    }

    RF_PRIORITY_DISEASES = {
        "anthrax",
        "blackleg",
        "pneumonia",
    }

    # ---------------------------------------------------------
    # MULTIMODAL FUSION
    # ---------------------------------------------------------
    if vision_pred and vision_pred != "unknown":
        # RF explicitly abstained. A valid image result is allowed to stand.
        if rf_is_unknown:
            predicted_class = vision_pred
            fusion_status = "vision_primary_rf_unknown"

        # Both models agree on a disease/healthy class.
        elif vision_pred == raw_symptom_class:
            predicted_class = vision_pred
            fusion_status = "models_agree"
            if rf_disease_accepted or vision_pred == "healthy":
                # Operational confidence adjustment; not a recalibrated probability.
                max_prob = min(0.99, max_prob + 0.10)

        # Vision is the preferred modality for FMD/LSD.
        elif vision_pred in VISION_PRIORITY_DISEASES:
            predicted_class = vision_pred

            if raw_symptom_class in RF_PRIORITY_DISEASES and rf_disease_accepted:
                secondary_suspected_condition = raw_symptom_class
                fusion_status = "vision_priority_conflict"
            elif not rf_disease_accepted:
                fusion_status = "vision_priority_rf_low_confidence"
            else:
                fusion_status = "vision_priority_conflict"

        # Vision says healthy: only high-confidence RF Anthrax/Blackleg/Pneumonia
        # is allowed to override it.
        elif vision_pred == "healthy":
            if (
                raw_symptom_class in RF_PRIORITY_DISEASES
                and rf_disease_accepted
            ):
                predicted_class = raw_symptom_class
                fusion_status = "rf_priority_over_vision_healthy"
            elif raw_symptom_class in VISION_PRIORITY_DISEASES:
                predicted_class = "healthy"
                fusion_status = (
                    "vision_healthy_priority_over_rf_fmd_lsd"
                    if rf_disease_accepted
                    else "vision_healthy_rf_fmd_lsd_low_confidence"
                )
            else:
                predicted_class = "healthy"
                fusion_status = "vision_healthy_priority"

        # Unexpected future vision class: only accept a high-confidence
        # RF-priority disease.
        elif (
            raw_symptom_class in RF_PRIORITY_DISEASES
            and rf_disease_accepted
        ):
            predicted_class = raw_symptom_class
            fusion_status = "rf_priority_conflict"

        # Generic disagreement: prefer vision if RF is not accepted.
        elif not rf_disease_accepted:
            predicted_class = vision_pred
            fusion_status = "vision_primary_symptom_low_confidence"

        else:
            predicted_class = raw_symptom_class
            secondary_suspected_condition = vision_pred
            fusion_status = "rf_primary_conflicting_vision"

    else:
        # No valid vision result.
        if rf_is_unknown:
            predicted_class = "unknown"
            fusion_status = "clinical_model_abstained"
        elif rf_disease_accepted:
            predicted_class = raw_symptom_class
            fusion_status = "symptom_only"
        else:
            predicted_class = "unknown"
            fusion_status = "below_symptom_threshold"

    # ---------------------------------------------------------
    # PROTOCOL-INFORMED APPLICATION TRIAGE
    # ---------------------------------------------------------
    # These are application-level triage rules informed by DAHD/WOAH
    # principles: suspected important communicable diseases require prompt
    # veterinary follow-up; severe clinical signs require urgent attention;
    # administrative factors such as unknown vaccination status are risk
    # modifiers, not emergencies by themselves.
    urgency = "Low"
    reasons = []

    severity_rank = {"Low": 0, "Medium": 1, "High": 2, "Critical": 3}

    def raise_urgency(level: str) -> None:
        nonlocal urgency
        if severity_rank[level] > severity_rank[urgency]:
            urgency = level

    if predicted_class == "healthy" and positive_symptoms == 0:
        reasons.append("No positive clinical symptoms were selected and the image model did not indicate a disease-specific pattern.")
    elif predicted_class == "unknown":
        reasons.append("There is insufficient evidence for a disease-level prediction; veterinary assessment is recommended if symptoms develop or persist.")
        raise_urgency("Low")
    else:
        reasons.append("A disease-level finding requires veterinary verification rather than being treated as a confirmed diagnosis.")
        raise_urgency("Medium")

    # Model disagreement means conflicting evidence and should be reviewed.
    if secondary_suspected_condition:
        raise_urgency("High")
        reasons.append(
            "Clinical and image models produced conflicting disease hypotheses; veterinary verification is required."
        )

    # High-priority communicable diseases warrant prompt veterinary/public-
    # health follow-up under disease-control principles.
    if predicted_class in {"foot_and_mouth", "lumpy_virus", "anthrax"}:
        raise_urgency("High")
        reasons.append(
            "The suspected disease requires prompt veterinary follow-up and surveillance/control assessment."
        )

    # Recent fever indicates an acute clinical presentation, but fever alone
    # is not treated as a critical emergency.
    if report.days_since_onset <= 2 and report.fever:
        raise_urgency("Medium")
        reasons.append("Acute fever with recent onset requires prompt clinical assessment.")

    vaccination_status = report.vaccination_status.strip().lower()
    vaccination_risk = vaccination_status in {"unvaccinated", "unsure", "unknown"}

    # Vaccination status modifies the urgency only when a disease is suspected.
    if vaccination_risk and predicted_class not in {"healthy", "unknown"}:
        raise_urgency("High")
        reasons.append("Vaccination status is unknown or the animal is unvaccinated.")
    elif vaccination_risk and predicted_class == "healthy" and positive_symptoms == 0:
        reasons.append(
            "Vaccination status is unknown or incomplete; update vaccination records during routine follow-up."
        )

    # Severe systemic signs take precedence over other levels.
    if report.breathing_issues or report.diarrhea:
        raise_urgency("Critical")
        reasons.append(
            "Severe systemic symptoms detected; prompt veterinary assessment is required."
        )

    advisory_data = DISEASE_SOPS.get(
        predicted_class,
        DISEASE_SOPS["unknown"],
    ).copy()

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
            "secondary_suspected_condition": secondary_suspected_condition,
            "secondary_complication": secondary_suspected_condition,
            "confidence_score": round(max_prob, 2),
            "acceptance_threshold": round(confidence_threshold, 2),
            "fusion_status": fusion_status,
            "clinical_input_quality": "sufficient",
            "positive_symptom_count": positive_symptoms,
            "clinical_model_class": raw_symptom_class,
            "clinical_model_confidence": round(max_prob, 2),
            "confidence_source": (
                "vision_model" if fusion_status.startswith("vision")
                else "clinical_model"
            ),
        },
        "urgency_assessment": {
            "level": urgency,
            "reasons": reasons,
            "days_active": report.days_since_onset,
        },
        "advisory": advisory_data,
        "geospatial_trigger_required": predicted_class in [
            "foot_and_mouth",
            "lumpy_virus",
            "anthrax",
        ],
    }


@app.post("/predict-image")
async def predict_image(file: UploadFile = File(...)):
    """
    Primary Image Classification via local TFLite model.
    Optimized for low peak memory during inference.
    """
    if not vision_interpreter:
        raise HTTPException(status_code=503, detail="TFLite vision model missing or failed to load.")

    try:
        image_bytes = await file.read()
        if len(image_bytes) == 0:
            raise HTTPException(status_code=400, detail="Empty image file uploaded.")
        
        # 1. Reject large uploads to prevent memory spikes
        if len(image_bytes) > 10 * 1024 * 1024:  # 10 MB limit
            raise HTTPException(status_code=413, detail="Image exceeds 10MB limit.")

        # 2. Decode and resize inside context manager
        with Image.open(io.BytesIO(image_bytes)) as im:
            img = im.convert('RGB').resize((224, 224))
        
        # Free raw bytes before converting to float array
        del image_bytes

        # 3. Convert to float32 NumPy array
        img_array = np.asarray(img, dtype=np.float32)
        del img
        input_data = np.expand_dims(img_array, axis=0)

        # Ensure the local TFLite model receives the expected 224x224x3 tensor.
        expected_shape = tuple(VISION_INPUT_DETAILS[0].get("shape", []))
        if expected_shape and expected_shape != input_data.shape:
            raise HTTPException(
                status_code=500,
                detail=f"Vision model input shape mismatch: expected {expected_shape}, got {input_data.shape}"
            )

        # 4. Invoke local model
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

        return {
            "status": "success",
            "engine": "tflite-local",
            "filename": file.filename,
            "predicted_disease": "unknown" if fallback_required else predicted_disease,
            "confidence": round(max_confidence, 2),
            "fallback_required": fallback_required,
            "message": "Confidence below 70%. Frontend should prompt fallback or trigger Gemini API." if fallback_required else "High confidence prediction from TFLite."
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Image processing failed: {str(e)}")

    finally:
        # Crucial: Releases temp files on Render's disk
        await file.close()

@app.post("/outbreak-risk")
async def calculate_outbreak_risk(payload: RiskRequest):
    """
    Calculate outbreak risk from:
      1. The deployed NADRES historical disease/district risk model.
      2. Current local reported-case surveillance pressure.

    Live weather is returned as context only. It is not fed to the deployed
    NADRES model because the current artifact requires only disease_name and
    district_name.

    The final composite is an operational surveillance score, not a calibrated
    outbreak probability.
    """
    if not geo_model_artifact:
        raise HTTPException(status_code=503, detail="NADRES risk model missing.")

    if not geo_model_valid:
        raise HTTPException(
            status_code=503,
            detail=(
                "NADRES risk model artifact failed validation: "
                f"{geo_model_validation_reason}"
            ),
        )

    try:
        weather_url = (
            "https://api.open-meteo.com/v1/forecast"
            f"?latitude={payload.latitude}&longitude={payload.longitude}"
            "&current=temperature_2m,relative_humidity_2m,precipitation"
        )
        weather_source_status = "live"
        try:
            response = requests.get(weather_url, timeout=5)
            response.raise_for_status()
            data = response.json()
            current_weather = data.get("current", {})
            temp = float(current_weather.get("temperature_2m", 30.0))
            humidity = float(current_weather.get("relative_humidity_2m", 60.0))
            rainfall = float(current_weather.get("precipitation", 0.0))
        except Exception:
            temp, humidity, rainfall = 30.0, 60.0, 0.0
            weather_source_status = "fallback"

        risk_model = geo_model_artifact.get("risk_model")
        if risk_model is None:
            raise HTTPException(
                status_code=503,
                detail="NADRES risk model artifact is invalid: risk_model missing.",
            )

        model_features = geo_model_artifact.get("features")
        if not model_features:
            raise HTTPException(
                status_code=503,
                detail="NADRES risk model artifact is invalid: feature schema missing.",
            )

        required_geo_features = {"disease_name", "district_name"}
        missing_geo_features = required_geo_features.difference(model_features)
        if missing_geo_features:
            raise HTTPException(
                status_code=503,
                detail=(
                    "NADRES artifact is incompatible with the deployed API. "
                    f"Missing required features: {sorted(missing_geo_features)}"
                ),
            )

        disease_aliases = geo_model_artifact.get("disease_aliases", {})
        supported_diseases = set(disease_aliases.values())

        incoming_disease = str(payload.disease).strip()
        incoming_key = _normalise_lookup_text(incoming_disease)

        # Application -> NADRES disease names. Never map haemorrhagic
        # septicaemia to pneumonia; they are separate diseases.
        app_to_nadres = {
            "foot and mouth": "foot_and_mouth",
            "foot_and_mouth": "foot_and_mouth",
            "foot-and-mouth": "foot_and_mouth",
            "lumpy virus": "lumpy_skin_disease",
            "lumpy_virus": "lumpy_skin_disease",
            "lumpy skin disease": "lumpy_skin_disease",
            "anthrax": "anthrax",
            "blackleg": "black_quarter",
            "black quarter": "black_quarter",
            "pneumonia": "pneumonia",
        }

        if incoming_key in app_to_nadres:
            disease_name = app_to_nadres[incoming_key]
        else:
            normalized_aliases = {
                _normalise_lookup_text(key): value
                for key, value in disease_aliases.items()
            }
            disease_name = normalized_aliases.get(
                incoming_key,
                incoming_disease,
            )

        disease_supported = disease_name in supported_diseases

        # Prefer an explicit frontend district. If absent, resolve it from
        # coordinates. Never invent a default district.
        district_source = "request"
        district_name = _canonical_district_name(payload.district)

        if payload.district and not district_name:
            district_source = "unrecognized_request_district"
        elif district_name is None:
            district_name, district_source = _resolve_district_from_coordinates(
                payload.latitude,
                payload.longitude,
            )

        ml_prob = None
        ml_score = None
        ml_alert = False
        ml_status = "unavailable"
        ml_reason = None
        ml_threshold = float(
            geo_model_artifact["risk_threshold"]
        )

        if not disease_supported:
            ml_reason = (
                "Disease is not present in the NADRES training artifact."
            )
        elif district_name is None:
            ml_reason = (
                "District could not be resolved from the request or coordinates; "
                "NADRES ML requires a trained district category."
            )
        elif district_source == "unrecognized_request_district":
            ml_reason = (
                "Provided district is outside the NADRES training categories."
            )
        else:
            try:
                model_input = pd.DataFrame([{
                    "disease_name": disease_name,
                    "district_name": district_name,
                }])

                missing_runtime = [
                    feature
                    for feature in model_features
                    if feature not in model_input.columns
                ]
                if missing_runtime:
                    raise ValueError(
                        "Runtime feature mismatch: "
                        f"missing {missing_runtime}"
                    )

                model_input = model_input[model_features]

                ml_prob = float(
                    risk_model.predict_proba(model_input)[0][1]
                )
                ml_score = int(round(ml_prob * 100))
                ml_alert = ml_prob >= ml_threshold
                ml_status = "available"

            except ValueError as model_error:
                ml_reason = str(model_error)
            except Exception as model_error:
                ml_reason = (
                    f"NADRES ML inference unavailable: {str(model_error)}"
                )

        # Operational heuristic. This is not an ML probability.
        surveillance_score = min(int(round((payload.local_cases_reported / 20.0) * 100)), 100)

        if ml_score is not None:
            final_risk_score = int(round((ml_score * 0.4) + (surveillance_score * 0.6)))
            risk_method = "NADRES ML historical risk + local surveillance pressure"
        else:
            final_risk_score = surveillance_score
            risk_method = "Local surveillance pressure only; NADRES ML unavailable"

        final_risk_score = max(0, min(final_risk_score, 100))

        if final_risk_score >= 75:
            zone, radius_km = "Red", 10
            action = "High surveillance priority. Escalate to veterinary/public-health authorities and investigate the local cluster."
        elif final_risk_score >= 50:
            zone, radius_km = "Orange", 5
            action = "Elevated risk. Increase veterinary surveillance, verify reported cases, and strengthen movement/biosecurity controls."
        elif final_risk_score >= 25:
            zone, radius_km = "Yellow", 2
            action = "Moderate surveillance concern. Monitor nearby herds and verify new reports promptly."
        else:
            zone, radius_km = "Green", 0
            action = "Low current surveillance risk. Maintain routine biosecurity and continue reporting suspected cases."

        return {
            "geospatial_data": {
                "lat": payload.latitude,
                "lng": payload.longitude,
                "district": district_name,
                "district_source": district_source,
            },
            "live_weather": {
                "temperature": f"{temp:.1f}°C",
                "humidity": f"{humidity:.1f}%",
                "rainfall": f"{rainfall:.1f}mm",
                "source_status": weather_source_status,
                "used_by_ml": False,
            },
            "disease_context": incoming_disease,
            "nadres_disease": disease_name,
            "risk_method": risk_method,
            "engine_breakdown": {
                "nadres_ml_score": ml_score,
                "nadres_ml_probability": round(ml_prob, 4) if ml_prob is not None else None,
                "nadres_ml_threshold": round(ml_threshold, 6),
                "nadres_ml_alert": ml_alert,
                "nadres_ml_status": ml_status,
                "nadres_ml_reason": ml_reason,
                "district_source": district_source,
                "surveillance_density_score": surveillance_score,
            },
            "metrics": {
                "final_risk_score": final_risk_score,
                "risk_zone": zone,
                "containment_radius_km": radius_km,
            },
            "advisory": action,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Outbreak risk calculation failed: {str(e)}")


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