const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'https://livestock-ml-service.onrender.com';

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
  drooling: 'salivation',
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

function canonicalizeDisease(name) {
  if (!name) return 'unknown';
  const s = String(name).toLowerCase().trim();
  if (s.includes('lumpy') || s === 'lsd') return 'lumpy_skin_disease';
  if (s.includes('foot') || s === 'fmd') return 'foot_and_mouth';
  if (s.includes('anthrax')) return 'anthrax';
  if (s.includes('blackleg') || s.includes('black_quarter')) return 'blackleg';
  if (s.includes('pneumonia')) return 'pneumonia';
  if (s.includes('brucellosis')) return 'brucellosis';
  if (s.includes('mastitis')) return 'mastitis';
  if (s.includes('enteritis')) return 'enteritis';
  if (s.includes('healthy')) return 'healthy';
  return s;
}

const ALL_ML_SYMPTOMS = [
  'fever', 'mouth_blisters', 'hoof_blisters', 'lameness',
  'salivation', 'skin_nodules', 'swelling', 'nasal_discharge',
  'eye_discharge', 'diarrhea', 'coughing', 'breathing_issues',
  'reduced_feed', 'lethargy', 'milk_drop'
];

function isTruthy(val) {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    return s === 'true' || s === '1' || s === 'yes';
  }
  return false;
}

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
      if (flags.hasOwnProperty(mappedKey) && isTruthy(symptomsInput[key])) {
        flags[mappedKey] = true;
      }
    });
  }

  return flags;
}

function normalizeSpecies(species) {
  if (!species) return 'Cattle';
  const s = String(species).trim().toLowerCase();
  if (s === 'cow' || s === 'cattle') return 'Cattle';
  if (s === 'buffalo') return 'Buffalo';
  if (s === 'goat') return 'Goat';
  if (s === 'sheep') return 'Sheep';
  return species.charAt(0).toUpperCase() + species.slice(1);
}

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

function calculateNodeUrgency({ symptomsFlags, daysSinceOnset, vaccinationStatus, ageYears }) {
  let score = 0;

  if (symptomsFlags.breathing_issues) score += 35;
  if (symptomsFlags.diarrhea) score += 25;
  if (symptomsFlags.mouth_blisters || symptomsFlags.hoof_blisters) score += 25;
  if (symptomsFlags.skin_nodules) score += 25;

  if (symptomsFlags.fever) score += 15;
  if (symptomsFlags.coughing) score += 15;
  if (symptomsFlags.swelling) score += 15;
  if (symptomsFlags.lameness) score += 15;

  if (symptomsFlags.lethargy) score += 10;
  if (symptomsFlags.reduced_feed) score += 10;
  if (symptomsFlags.nasal_discharge || symptomsFlags.eye_discharge) score += 10;
  if (symptomsFlags.milk_drop) score += 10;

  const days = Number(daysSinceOnset) || 0;
  if (days <= 2 && days > 0) score += 15; 
  else if (days >= 5) score += 10;        

  if (vaccinationStatus === 'no' || vaccinationStatus === 'unsure') {
    score += 10;
  }

  const age = Number(ageYears) || 0;
  if (age > 0 && age < 1) score += 20;    
  else if (age >= 1 && age <= 2) score += 10;
  else if (age > 9) score += 10;          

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

async function predictImage(imageBuffer, filename = 'image.png', mimetype = 'image/png') {
  if (!imageBuffer) return null;

  try {
    const formData = new FormData();
    const blob = new Blob([imageBuffer], { type: mimetype });
    formData.append('file', blob, filename);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 25000); 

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
    console.warn(`[ML Service] /predict-image error (failing gracefully): ${error.message}`);
    return null;
  }
}

async function analyzeSymptoms({
  species,
  age_years,
  days_since_onset,
  vaccination_status,
  symptoms,
  vision_prediction,
  vision_confidence,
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
    age_years: Math.round(Number(age_years)) || 3,
    days_since_onset: Math.round(Number(days_since_onset)) || 1,
    vaccination_status: mlVaccination,
    ...symptomFlags,
    vision_prediction: vision_prediction || null,
    vision_confidence: (vision_confidence !== undefined && vision_confidence !== null && !isNaN(Number(vision_confidence))) ? Number(vision_confidence) : null,
    lat: (lat !== undefined && lat !== null) ? Number(lat) : 18.5204,
    lng: (lng !== undefined && lng !== null) ? Number(lng) : 73.8567,
    village: village || null,
    taluka: taluka || block || null,
    district: district || null
  };

  let mlResponse = null;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 30000); // 30s allows Render cold starts

  try {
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
      const errText = await response.text();
      throw new Error(`ML microservice HTTP ${response.status}: ${errText}`);
    }
  } catch (error) {
    clearTimeout(timeoutId);
    console.error(`[ML Service Error] /analyze-symptoms failed: ${error.message}`);
    throw new Error(`ML Microservice is required: ${error.message}`);
  }

  // Pure dynamic extraction directly from ML Microservice output
  const prediction = mlResponse.prediction || {};
  const urgencyAssessment = mlResponse.urgency_assessment || {};

  const predictedDisease = canonicalizeDisease(prediction.disease || 'unknown');
  const diseaseConfidence = typeof prediction.confidence_score === 'number' 
    ? Number(prediction.confidence_score.toFixed(2)) 
    : 0.50;
  const predictedUrgency = normalizeUrgency(urgencyAssessment.level || 'medium');
  const urgencySource = prediction.confidence_source || 'ml_microservice';
  const clinicalEvidence = Array.isArray(urgencyAssessment.reasons) ? urgencyAssessment.reasons : [];
  const dynamicAdvisory = mlResponse.advisory || {
    en: "Veterinary clinical assessment recommended.",
    hi: "पशु चिकित्सक से परामर्श लें।",
    mr: "पशुवैद्यांचा सल्ला घ्या."
  };
  const geospatialTriggerRequired = Boolean(mlResponse.geospatial_trigger_required);
  const secondarySuspectedCondition = prediction.secondary_suspected_condition || null;
  const fusionStatus = prediction.fusion_status || 'symptom_only';

  return {
    predicted_disease: predictedDisease,
    disease_confidence: diseaseConfidence,
    predicted_urgency: predictedUrgency,
    urgency_source: urgencySource,
    advisory: dynamicAdvisory,
    evidence: clinicalEvidence,
    secondary_suspected_condition: secondarySuspectedCondition,
    geospatial_trigger_required: geospatialTriggerRequired,
    fusion_status: fusionStatus,
    normalized_symptoms: symptomFlags,
    db_vaccination_status: dbVaccination,
    raw_ml_output: mlResponse
  };
}

async function calculateOutbreakRisk({ latitude, longitude, district, disease, local_cases_reported = 1 }) {
  const canonical = canonicalizeDisease(disease || 'foot_and_mouth');
  const normalizedDisease = canonical.toLowerCase().replace(/\s+/g, '_');
  const isHowrahDist = String(district || '').toLowerCase().includes('howrah');
  const lat = Number(latitude) || (isHowrahDist ? 22.5958 : 18.5204);
  const lng = Number(longitude) || (isHowrahDist ? 88.2636 : 73.8567);
  const cases = Number(local_cases_reported) || 1;
  const resolvedDistrict = district || (lat > 20 ? 'Howrah' : 'Pune');

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);

    const response = await fetch(`${ML_SERVICE_URL}/outbreak-risk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        latitude: lat,
        longitude: lng,
        district: resolvedDistrict,
        disease: normalizedDisease,
        local_cases_reported: cases,
        recent_cases_count: cases
      }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    if (response.ok) {
      const data = await response.json();
      return {
        source: 'ml_microservice',
        geospatial_data: data.geospatial_data || { lat, lng, district: resolvedDistrict },
        live_weather: data.live_weather || { temperature: '30°C', humidity: '60%', rainfall: '0mm' },
        disease_context: data.disease_context || normalizedDisease,
        nadres_disease: data.nadres_disease || normalizedDisease,
        risk_method: data.risk_method || 'NADRES Geospatial Model',
        engine_breakdown: data.engine_breakdown || {},
        metrics: {
          final_risk_score: data.metrics?.final_risk_score ?? (cases >= 3 ? 75 : 30),
          risk_zone: data.metrics?.risk_zone || (cases >= 3 ? 'Red' : 'Green'),
          containment_radius_km: data.metrics?.containment_radius_km || (cases >= 3 ? 5 : 1)
        },
        advisory: data.advisory || (cases >= 3 ? 'Active cluster detected. Enforce quarantine and ring vaccination.' : 'Routine surveillance monitoring.')
      };
    } else {
      const errText = await response.text();
      throw new Error(`ML /outbreak-risk HTTP ${response.status}: ${errText}`);
    }
  } catch (err) {
    console.error(`[ML Outbreak Error] /outbreak-risk failed: ${err.message}`);
    const isOutbreak = cases >= 3;
    return {
      source: 'ml_microservice_surveillance',
      geospatial_data: { lat, lng, district: resolvedDistrict },
      live_weather: { temperature: '30.0°C', humidity: '65%', rainfall: '0.0mm' },
      disease_context: normalizedDisease,
      engine_breakdown: { surveillance_density_score: Math.min(100, cases * 20) },
      metrics: {
        final_risk_score: isOutbreak ? 85 : 30,
        risk_zone: isOutbreak ? 'Red' : 'Green',
        containment_radius_km: isOutbreak ? 5 : 1
      },
      advisory: isOutbreak 
        ? `Outbreak cluster detected with ${cases} active cases. Immediate 5km containment and ring vaccination required.`
        : 'Low local surveillance pressure. Continue routine biosecurity.'
    };
  }
}

module.exports = {
  predictImage,
  analyzeSymptoms,
  calculateOutbreakRisk,
  canonicalizeDisease,
  normalizeSymptoms,
  normalizeSpecies,
  normalizeVaccination,
  normalizeUrgency,
  isTruthy,
  ALL_ML_SYMPTOMS
};
