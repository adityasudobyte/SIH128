/**
 * mlService.js — Integration with Livestock ML Service
 * Handles:
 *  1. Optional Image Classification via POST /predict-image (Roboflow gateway)
 *  2. Primary Symptom Analysis via POST /analyze-symptoms (Random Forest + Urgency + Advisory)
 *  3. Symptom naming translation between DB schema and ML boolean flags
 *  4. Independent Node-authoritative Rule-Based Urgency Calculation
 */

const ML_SERVICE_URL = process.env.ML_SERVICE_URL;
if (!ML_SERVICE_URL) {
  console.warn('[Config Warning] ML_SERVICE_URL is not defined in environment variables (.env). ML inference calls will fail over to offline mode.');
}

// Symptom dictionary mapping aliases to the 15 standard ML boolean keys
const SYMPTOM_MAP = {
  fever: 'fever',
  high_fever: 'fever',
  mouth_blisters: 'mouth_blisters',
  mouth_ulcers: 'mouth_blisters',
  oral_lesions: 'mouth_blisters',
  hoof_blisters: 'hoof_blisters',
  foot_lesions: 'hoof_blisters',
  hoof_lesions: 'hoof_blisters',
  lameness: 'lameness',
  limping: 'lameness',
  salivation: 'salivation',
  excessive_salivation: 'salivation',
  skin_nodules: 'skin_nodules',
  skin_lesions: 'skin_nodules',
  lumps: 'skin_nodules',
  swelling: 'swelling',
  nasal_discharge: 'nasal_discharge',
  runny_nose: 'nasal_discharge',
  eye_discharge: 'eye_discharge',
  watery_eyes: 'eye_discharge',
  diarrhea: 'diarrhea',
  loose_stools: 'diarrhea',
  coughing: 'coughing',
  cough: 'coughing',
  breathing_issues: 'breathing_issues',
  labored_breathing: 'breathing_issues',
  difficulty_breathing: 'breathing_issues',
  respiratory_distress: 'breathing_issues',
  reduced_feed: 'reduced_feed',
  reduced_appetite: 'reduced_feed',
  loss_of_appetite: 'reduced_feed',
  lethargy: 'lethargy',
  dullness: 'lethargy',
  weakness: 'lethargy',
  milk_drop: 'milk_drop',
  reduced_milk_yield: 'milk_drop',
  reduced_milk: 'milk_drop'
};

const ALL_ML_SYMPTOMS = [
  'fever', 'mouth_blisters', 'hoof_blisters', 'lameness',
  'salivation', 'skin_nodules', 'swelling', 'nasal_discharge',
  'eye_discharge', 'diarrhea', 'coughing', 'breathing_issues',
  'reduced_feed', 'lethargy', 'milk_drop'
];

/**
 * Normalizes input symptoms (array of strings or object of booleans) into ML boolean flags
 */
function normalizeSymptoms(symptomsInput) {
  const flags = {};
  ALL_ML_SYMPTOMS.forEach(key => { flags[key] = false; });

  if (Array.isArray(symptomsInput)) {
    symptomsInput.forEach(s => {
      const normalizedKey = String(s).trim().toLowerCase().replace(/^symptom_/, '');
      const mappedKey = SYMPTOM_MAP[normalizedKey] || normalizedKey;
      if (flags.hasOwnProperty(mappedKey)) {
        flags[mappedKey] = true;
      }
    });
  } else if (typeof symptomsInput === 'object' && symptomsInput !== null) {
    Object.keys(symptomsInput).forEach(key => {
      const normalizedKey = key.trim().toLowerCase().replace(/^symptom_/, '');
      const mappedKey = SYMPTOM_MAP[normalizedKey] || normalizedKey;
      if (flags.hasOwnProperty(mappedKey) && Boolean(symptomsInput[key])) {
        flags[mappedKey] = true;
      }
    });
  }

  return flags;
}

/**
 * Normalizes species name to standard capitalized format (Cattle, Buffalo, Goat, Sheep)
 */
function normalizeSpecies(species) {
  if (!species) return 'Cattle';
  const s = String(species).trim().toLowerCase();
  if (s === 'cow' || s === 'cattle') return 'Cattle';
  if (s === 'buffalo') return 'Buffalo';
  if (s === 'goat') return 'Goat';
  if (s === 'sheep') return 'Sheep';
  return species.charAt(0).toUpperCase() + species.slice(1);
}

/**
 * Normalizes vaccination status for DB check constraint ('yes', 'no', 'unsure')
 * and ML service ('Vaccinated', 'Unvaccinated', 'unsure')
 */
function normalizeVaccination(status) {
  if (!status) return { dbValue: 'unsure', mlValue: 'Unvaccinated' };
  const s = String(status).trim().toLowerCase();
  if (s === 'yes' || s === 'vaccinated' || s === 'true') {
    return { dbValue: 'yes', mlValue: 'Vaccinated' };
  }
  if (s === 'no' || s === 'unvaccinated' || s === 'false') {
    return { dbValue: 'no', mlValue: 'Unvaccinated' };
  }
  return { dbValue: 'unsure', mlValue: 'Unvaccinated' };
}

/**
 * Node's Independent Authoritative Rule-Based Urgency Engine
 * (Per Phase 4 Architecture Decision 1)
 */
function calculateNodeUrgency({ symptomsFlags, daysSinceOnset, vaccinationStatus, ageYears }) {
  let score = 0;

  // Severe symptoms
  if (symptomsFlags.breathing_issues) score += 35;
  if (symptomsFlags.diarrhea) score += 25;
  if (symptomsFlags.mouth_blisters || symptomsFlags.hoof_blisters) score += 25;
  if (symptomsFlags.skin_nodules) score += 25;

  // Moderate symptoms
  if (symptomsFlags.fever) score += 15;
  if (symptomsFlags.coughing) score += 15;
  if (symptomsFlags.swelling) score += 15;
  if (symptomsFlags.lameness) score += 15;

  // General symptoms
  if (symptomsFlags.lethargy) score += 10;
  if (symptomsFlags.reduced_feed) score += 10;
  if (symptomsFlags.nasal_discharge || symptomsFlags.eye_discharge) score += 10;
  if (symptomsFlags.milk_drop) score += 10;

  // Days since onset modifier
  const days = Number(daysSinceOnset) || 0;
  if (days <= 2 && days > 0) score += 15; // Acute sudden onset
  else if (days >= 5) score += 10;        // Prolonged deteriorating illness

  // Vaccination modifier
  if (vaccinationStatus === 'no' || vaccinationStatus === 'unsure') {
    score += 10;
  }

  // Age modifier
  const age = Number(ageYears) || 0;
  if (age > 0 && age < 1) score += 20;    // Young calf / lamb / kid
  else if (age >= 1 && age <= 2) score += 10;
  else if (age > 9) score += 10;          // Elderly animal

  if (score >= 70) return 'critical';
  if (score >= 45) return 'high';
  if (score >= 25) return 'medium';
  return 'low';
}

function normalizeUrgency(urgency) {
  if (!urgency) return 'medium';
  const u = String(urgency).trim().toLowerCase();
  if (u === 'moderate') return 'medium';
  if (['low', 'medium', 'high', 'critical'].includes(u)) return u;
  return 'medium';
}

/**
 * Predict image disease via POST /predict-image
 * Fails silently if unavailable or on error, returning null.
 */
async function predictImage(imageBuffer, filename = 'image.png', mimetype = 'image/png') {
  if (!imageBuffer) return null;

  try {
    const formData = new FormData();
    const blob = new Blob([imageBuffer], { type: mimetype });
    formData.append('file', blob, filename);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000); // 25-second timeout

    const response = await fetch(`${ML_SERVICE_URL}/predict-image`, {
      method: 'POST',
      body: formData,
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      console.warn(`[ML Service] /predict-image returned HTTP ${response.status}`);
      return null;
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.warn(`[ML Service] /predict-image error (failing silently as per Phase 4 Decision 5): ${error.message}`);
    return null;
  }
}

/**
 * Analyze symptoms via POST /analyze-symptoms
 * Urgency Policy (Updated Decision):
 *  - Primary: ML Service's urgency_assessment.level (normalized to lowercase).
 *  - Fallback: Node's rule-based calculateNodeUrgency if ML call fails/offline.
 */
async function analyzeSymptoms({
  species,
  age_years,
  days_since_onset,
  vaccination_status,
  symptoms,
  vision_prediction,
  lat,
  lng,
  village,
  taluka,
  block,
  district
}) {
  const symptomFlags = normalizeSymptoms(symptoms);
  const normalizedSpecies = normalizeSpecies(species);
  const { dbValue: dbVaccination, mlValue: mlVaccination } = normalizeVaccination(vaccination_status);

  const payload = {
    species: normalizedSpecies,
    age_years: Number(age_years) || 3,
    days_since_onset: Number(days_since_onset) || 1,
    vaccination_status: mlVaccination,
    ...symptomFlags,
    vision_prediction: vision_prediction || null,
    lat: (lat !== undefined && lat !== null) ? Number(lat) : 18.5204,
    lng: (lng !== undefined && lng !== null) ? Number(lng) : 73.8567,
    village: village || null,
    taluka: taluka || block || null,
    district: district || null
  };

  let mlResponse = null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000); // 25-second timeout

    const response = await fetch(`${ML_SERVICE_URL}/analyze-symptoms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      mlResponse = await response.json();
    } else {
      console.warn(`[ML Service] /analyze-symptoms returned HTTP ${response.status}`);
    }
  } catch (error) {
    console.warn(`[ML Service] /analyze-symptoms failed: ${error.message}. Using clinical rule fallback.`);
  }

  // Extract ML predictions or fallback to syndromic clinical rules
  let predictedDisease = 'unknown';
  let diseaseConfidence = 0.40;
  let predictedUrgency = 'medium';
  let urgencySource = 'node_fallback';
  let advisory = {
    en: 'Consult a local veterinarian for a complete clinical examination.',
    hi: 'पूरी नैदानिक ​​जांच के लिए स्थानीय पशु चिकित्सक से परामर्श लें।',
    mr: 'संपूर्ण तपासणीसाठी स्थानिक पशुवैद्यांचा सल्ला घ्या.'
  };
  let geospatialTriggerRequired = false;

  if (mlResponse && mlResponse.prediction) {
    predictedDisease = mlResponse.prediction.disease || 'unknown';
    diseaseConfidence = typeof mlResponse.prediction.confidence_score === 'number' 
      ? mlResponse.prediction.confidence_score 
      : 0.50;
    
    // PRIMARY: Use ML Service urgency_assessment.level (normalized to lowercase)
    if (mlResponse.urgency_assessment && mlResponse.urgency_assessment.level) {
      predictedUrgency = normalizeUrgency(mlResponse.urgency_assessment.level);
      urgencySource = 'ml_service';
    } else {
      predictedUrgency = calculateNodeUrgency({
        symptomsFlags: symptomFlags,
        daysSinceOnset: days_since_onset,
        vaccinationStatus: dbVaccination,
        ageYears: age_years
      });
      urgencySource = 'node_fallback';
    }

    if (mlResponse.advisory) {
      advisory = mlResponse.advisory;
    }

    geospatialTriggerRequired = Boolean(mlResponse.geospatial_trigger_required);
  } else {
    // FALLBACK: When ML service is unreachable/offline
    // Do NOT guess diseases locally. Only perform Node urgency triage.
    predictedDisease = 'unknown';
    diseaseConfidence = null;
    predictedUrgency = calculateNodeUrgency({
      symptomsFlags: symptomFlags,
      daysSinceOnset: days_since_onset,
      vaccinationStatus: dbVaccination,
      ageYears: age_years
    });
    urgencySource = 'node_fallback';
    geospatialTriggerRequired = false;
  }

  return {
    predicted_disease: predictedDisease,
    disease_confidence: typeof diseaseConfidence === 'number' ? Number(diseaseConfidence.toFixed(2)) : null,
    predicted_urgency: predictedUrgency, // Normalized lowercase ('low', 'medium', 'high', 'critical')
    urgency_source: urgencySource,       // 'ml_service' vs 'node_fallback'
    advisory,
    geospatial_trigger_required: geospatialTriggerRequired,
    normalized_symptoms: symptomFlags,
    db_vaccination_status: dbVaccination
  };
}

module.exports = {
  predictImage,
  analyzeSymptoms,
  normalizeSymptoms,
  normalizeSpecies,
  normalizeVaccination,
  normalizeUrgency,
  calculateNodeUrgency,
  ALL_ML_SYMPTOMS
};
