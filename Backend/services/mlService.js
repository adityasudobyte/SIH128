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
 * Strict truthiness evaluation (prevents "false" or "0" string bug in JS)
 */
function isTruthy(val) {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    return s === 'true' || s === '1' || s === 'yes';
  }
  return false;
}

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
      if (flags.hasOwnProperty(mappedKey) && isTruthy(symptomsInput[key])) {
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

    if (predictedDisease === 'unknown') {
      advisory = {
        en: "Clinical Review Needed: Diagnostic confidence is below automated threshold. Isolate animal, provide hydration, and arrange an on-site clinical examination by a registered veterinarian.",
        hi: "नैदानिक समीक्षा आवश्यक: स्वचालित नैदानिक सीमा अपर्याप्त है। पशु को अलग रखें, स्वच्छ पानी दें और पंजीकृत पशु चिकित्सक से प्रत्यक्ष जांच करवाएं।",
        mr: "वैद्यकीय तपासणी आवश्यक: अचूक निदानासाठी पशुवैद्यकीय अधिकाऱ्यांमार्फत प्रत्यक्ष तपासणी आवश्यक आहे. जनावराला वेगळे ठेवा आणि स्वच्छ पाणी द्या."
      };
      if (predictedUrgency !== 'critical') {
        predictedUrgency = 'high';
      }
    } else if (mlResponse.advisory) {
      advisory = mlResponse.advisory;
    }

    geospatialTriggerRequired = Boolean(mlResponse.geospatial_trigger_required);
  } else {
    // FALLBACK: When remote ML service is unreachable/sleeping
    const s = symptomFlags;
    if (vision_prediction && vision_prediction !== 'unknown') {
      predictedDisease = vision_prediction;
      diseaseConfidence = 0.85;
      predictedUrgency = 'high';
      if (vision_prediction === 'foot_and_mouth') {
        advisory = {
          en: "Suspected Foot & Mouth Disease (Vision Primary). Quarantine infected animals immediately, disinfect shed with sodium carbonate 4%, and restrict herd movement.",
          mr: "लाळ्या खुरकूत (FMD) संशयित (दृष्टी आधारित). जनावरांना त्वरित वेगळे करा, गोठा निर्जंतुक करा आणि हालचाल थांबवा.",
          hi: "खुरपका-मुंहपका (FMD) संदिग्ध (दृष्टि आधारित)। प्रभावित पशुओं को तुरंत अलग करें और बाड़े को कीटाणुरहित करें।"
        };
        geospatialTriggerRequired = true;
      } else if (vision_prediction === 'lumpy_virus' || vision_prediction === 'lumpy_skin_disease') {
        advisory = {
          en: "Suspected Lumpy Skin Disease (Vision Primary). Isolate animal, apply antiseptic ointment on lesions, and control vector mosquitoes/flies.",
          mr: "लम्पी त्वचा रोग (LSD) संशयित (दृष्टी आधारित). जनावराला वेगळे ठेवा, जखमांवर मलम लावा आणि डास-माश्यांचे नियंत्रण करा.",
          hi: "लम्पी स्किन डिजीज (LSD) संदिग्ध (दृष्टि आधारित)। पशु को अलग रखें, घावों पर एंटीसेप्टिक लगाएं।"
        };
        geospatialTriggerRequired = true;
      }
    } else if (s.mouth_blisters || s.hoof_blisters || (s.salivation && s.lameness)) {
      predictedDisease = 'foot_and_mouth';
      diseaseConfidence = 0.88;
      predictedUrgency = 'critical';
      advisory = {
        en: "Suspected Foot & Mouth Disease. Quarantine infected animals immediately, disinfect shed with sodium carbonate 4%, and restrict herd movement.",
        mr: "लाळ्या खुरकूत (FMD) संशयित. जनावरांना त्वरित वेगळे करा, गोठा निर्जंतुक करा आणि हालचाल थांबवा.",
        hi: "खुरपका-मुंहपका (FMD) संदिग्ध। प्रभावित पशुओं को तुरंत अलग करें और बाड़े को कीटाणुरहित करें।"
      };
      geospatialTriggerRequired = true;
    } else if (s.skin_nodules || (s.swelling && s.fever)) {
      predictedDisease = 'lumpy_skin_disease';
      diseaseConfidence = 0.84;
      predictedUrgency = 'critical';
      advisory = {
        en: "Suspected Lumpy Skin Disease. Isolate animal, apply antiseptic ointment on lesions, and control vector mosquitoes/flies.",
        mr: "लम्पी त्वचा रोग (LSD) संशयित. जनावराला वेगळे ठेवा, जखमांवर मलम लावा आणि डास-माश्यांचे नियंत्रण करा.",
        hi: "लम्पी स्किन डिजीज (LSD) संदिग्ध। पशु को अलग रखें, घावों पर एंटीसेप्टिक लगाएं।"
      };
      geospatialTriggerRequired = true;
    } else if (s.breathing_issues && (s.fever || s.lethargy)) {
      predictedDisease = 'anthrax';
      diseaseConfidence = 0.79;
      predictedUrgency = 'critical';
      advisory = {
        en: "CRITICAL: Urgent veterinary intervention needed. Do not open carcasses. Disinfect area with 10% formalin.",
        mr: "अत्यंत गंभीर: तातडीने पशुवैद्यकीय मदत घ्या. मृतदेह कापू नका. परिसर १०% फॉर्मेलिनने निर्जंतुक करा.",
        hi: "गंभीर: तत्काल पशु चिकित्सक को बुलाएं। मृत शरीर को न छुएं/चीरें।"
      };
      geospatialTriggerRequired = true;
    } else if (s.diarrhea || s.reduced_feed) {
      predictedDisease = 'brucellosis';
      diseaseConfidence = 0.65;
      predictedUrgency = 'medium';
    } else {
      predictedDisease = 'unknown';
      diseaseConfidence = 0.40;
      predictedUrgency = 'high';
      advisory = {
        en: "Clinical Review Needed: Diagnostic confidence is below automated threshold. Isolate animal, provide hydration, and arrange an on-site clinical examination by a registered veterinarian.",
        hi: "नैदानिक समीक्षा आवश्यक: स्वचालित नैदानिक सीमा अपर्याप्त है। पशु को अलग रखें, स्वच्छ पानी दें और पंजीकृत पशु चिकित्सक से प्रत्यक्ष जांच करवाएं।",
        mr: "वैद्यकीय तपासणी आवश्यक: अचूक निदानासाठी पशुवैद्यकीय अधिकाऱ्यांमार्फत प्रत्यक्ष तपासणी आवश्यक आहे. जनावराला वेगळे ठेवा आणि स्वच्छ पाणी द्या."
      };
    }

    urgencySource = 'syndromic_rule_engine';
  }

/**
 * Generates pathognomonic clinical evidence explanations based on symptoms
 */
function generateClinicalEvidence({ symptomsFlags, species, vaccinationStatus, predictedDisease }) {
  const evidence = [];
  const s = symptomsFlags || {};

  if (s.mouth_blisters || s.hoof_blisters) {
    evidence.push("Concurrent oral blisters/ulcers or interdigital hoof vesicles detected");
  }
  if (s.salivation && s.lameness) {
    evidence.push("Profuse salivation accompanied by pronounced motor lameness");
  }
  if (s.skin_nodules || s.swelling) {
    evidence.push("Circumscribed cutaneous nodules and subcutaneous swelling observed");
  }
  if (s.breathing_issues || s.coughing) {
    evidence.push("Acute respiratory distress with labored breathing and nasal discharge");
  }
  if (s.fever) {
    evidence.push("Elevated pyrexia indicates acute febrile or infectious response");
  }
  if (vaccinationStatus === 'no') {
    evidence.push("Unvaccinated animal status elevates infection susceptibility");
  }
  if (predictedDisease === 'unknown') {
    evidence.push("Automated diagnostic confidence below acceptance threshold (0.94); field veterinary clinical examination and laboratory confirmation required");
  } else if (evidence.length === 0) {
    evidence.push("General syndromic presentation observed; close veterinary monitoring advised");
  }
  return evidence;
}

  const clinicalEvidence = (mlResponse && Array.isArray(mlResponse.evidence))
    ? mlResponse.evidence
    : generateClinicalEvidence({
        symptomsFlags: symptomFlags,
        species: normalizedSpecies,
        vaccinationStatus: dbVaccination,
        predictedDisease
      });

  return {
    predicted_disease: predictedDisease,
    disease_confidence: typeof diseaseConfidence === 'number' ? Number(diseaseConfidence.toFixed(2)) : null,
    predicted_urgency: predictedUrgency, // Normalized lowercase ('low', 'medium', 'high', 'critical')
    urgency_source: urgencySource,       // 'ml_service' vs 'node_fallback'
    advisory,
    evidence: clinicalEvidence,
    geospatial_trigger_required: geospatialTriggerRequired,
    normalized_symptoms: symptomFlags,
    db_vaccination_status: dbVaccination
  };
}

/**
 * Calls the ML Microservice's POST /outbreak-risk endpoint.
 * Evaluates live weather (Open-Meteo) + Random Forest Environmental model + Surveillance density.
 */
async function calculateOutbreakRisk({ latitude, longitude, disease, local_cases_reported = 1 }) {
  const normalizedDisease = (disease || 'foot_and_mouth').toLowerCase().replace(/\s+/g, '_');
  const lat = Number(latitude) || (normalizedDisease.includes('howrah') ? 22.5958 : 18.5204);
  const lng = Number(longitude) || (normalizedDisease.includes('howrah') ? 88.2636 : 73.8567);
  const cases = Number(local_cases_reported) || 1;

  if (ML_SERVICE_URL) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7000);

      const response = await fetch(`${ML_SERVICE_URL}/outbreak-risk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: lat,
          longitude: lng,
          disease: normalizedDisease,
          local_cases_reported: cases
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        return {
          source: 'ml_service',
          geospatial_data: data.geospatial_data || { lat, lng },
          live_weather: data.live_weather || { temperature: '30°C', humidity: '75%', rainfall: '0mm' },
          disease_context: data.disease_context || normalizedDisease,
          engine_breakdown: data.engine_breakdown || {
            environmental_ml_score: 30,
            surveillance_density_score: Math.min(100, cases * 10)
          },
          metrics: {
            final_risk_score: data.metrics?.final_risk_score || 50,
            risk_zone: data.metrics?.risk_zone || 'Orange',
            containment_radius_km: 10 // Standardized to 10 km
          },
          advisory: data.advisory || 'Initiate ring vaccination and active sector containment.'
        };
      }
    } catch (err) {
      console.warn(`[ML Service Warning] /outbreak-risk failed: ${err.message}. Using deterministic risk scoring.`);
    }
  }

  // Deterministic local engine fallback
  const surveillanceScore = Math.min(100, Math.round((cases / 15) * 100));
  const environmentalScore = 32;
  const finalScore = Math.round((surveillanceScore * 0.6) + (environmentalScore * 0.4));
  const zone = finalScore >= 70 ? 'Red' : finalScore >= 45 ? 'Orange' : 'Yellow';

  return {
    source: 'local_engine',
    geospatial_data: { lat, lng },
    live_weather: { temperature: '30.0°C', humidity: '78%', rainfall: '0.0mm' },
    disease_context: normalizedDisease,
    engine_breakdown: {
      environmental_ml_score: environmentalScore,
      surveillance_density_score: surveillanceScore
    },
    metrics: {
      final_risk_score: finalScore,
      risk_zone: zone,
      containment_radius_km: 10
    },
    advisory: zone === 'Red'
      ? 'Immediate state-level quarantine. Cluster detected with critical disease density.'
      : 'Initiate ring vaccination and active containment. Monitor herds closely.'
  };
}

module.exports = {
  predictImage,
  analyzeSymptoms,
  calculateOutbreakRisk,
  normalizeSymptoms,
  normalizeSpecies,
  normalizeVaccination,
  normalizeUrgency,
  calculateNodeUrgency,
  isTruthy,
  ALL_ML_SYMPTOMS
};
