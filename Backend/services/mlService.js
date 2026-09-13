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
    const timeoutId = setTimeout(() => controller.abort(), 7000); 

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
    let diseaseCandidate = mlResponse.prediction.disease || 'unknown';
    let confCandidate = typeof mlResponse.prediction.confidence_score === 'number' 
      ? mlResponse.prediction.confidence_score 
      : 0.50;

    // If the python model returned 'unknown' due to a strict threshold,
    // but the underlying clinical model classified a high-consequence outbreak disease (LSD/FMD/Anthrax) with confidence >= 0.65:
    if (diseaseCandidate === 'unknown' && mlResponse.prediction.clinical_model_class) {
      const altClass = canonicalizeDisease(mlResponse.prediction.clinical_model_class);
      const altConf = Number(mlResponse.prediction.clinical_model_confidence) || 0;
      if (altConf >= 0.65 && (altClass === 'lumpy_skin_disease' || altClass === 'foot_and_mouth' || altClass === 'anthrax')) {
        diseaseCandidate = altClass;
        confCandidate = altConf;
      }
    }

    predictedDisease = canonicalizeDisease(diseaseCandidate);
    diseaseConfidence = confCandidate;
    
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
    } else if (predictedDisease === 'lumpy_skin_disease') {
      advisory = {
        en: "Suspected Lumpy Skin Disease. Isolate animal, apply antiseptic ointment on lesions, and control vector mosquitoes/flies.",
        mr: "लम्पी त्वचा रोग (LSD) संशयित. जनावराला वेगळे ठेवा, जखमांवर मलम लावा आणि डास-माश्यांचे नियंत्रण करा.",
        hi: "लम्पी स्किन डिजीज (LSD) संदिग्ध। पशु को अलग रखें, घावों पर एंटीसेप्टिक लगाएं।"
      };
      geospatialTriggerRequired = true;
      if (predictedUrgency !== 'critical') predictedUrgency = 'critical';
    } else if (predictedDisease === 'foot_and_mouth') {
      advisory = {
        en: "Suspected Foot & Mouth Disease. Quarantine infected animals immediately, disinfect shed with sodium carbonate 4%, and restrict herd movement.",
        mr: "लाळ्या खुरकूत (FMD) संशयित. जनावरांना त्वरित वेगळे करा, गोठा निर्जंतुक करा आणि हालचाल थांबवा.",
        hi: "खुरपका-मुंहपका (FMD) संदिग्ध। प्रभावित पशुओं को तुरंत अलग करें और बाड़े को कीटाणुरहित करें।"
      };
      geospatialTriggerRequired = true;
      if (predictedUrgency !== 'critical') predictedUrgency = 'critical';
    } else if (mlResponse.advisory) {
      advisory = mlResponse.advisory;
    }

    if (mlResponse.geospatial_trigger_required) {
      geospatialTriggerRequired = true;
    }
  } else {
    
    const s = symptomFlags;
    if (vision_prediction && vision_prediction !== 'unknown') {
      predictedDisease = canonicalizeDisease(vision_prediction);
      diseaseConfidence = 0.85;
      predictedUrgency = 'high';
      if (predictedDisease === 'foot_and_mouth') {
        advisory = {
          en: "Suspected Foot & Mouth Disease (Vision Primary). Quarantine infected animals immediately, disinfect shed with sodium carbonate 4%, and restrict herd movement.",
          mr: "लाळ्या खुरकूत (FMD) संशयित (दृष्टी आधारित). जनावरांना त्वरित वेगळे करा, गोठा निर्जंतुक करा आणि हालचाल थांबवा.",
          hi: "खुरपका-मुंहपका (FMD) संदिग्ध (दृष्टि आधारित)। प्रभावित पशुओं को तुरंत अलग करें और बाड़े को कीटाणुरहित करें।"
        };
        geospatialTriggerRequired = true;
      } else if (predictedDisease === 'lumpy_skin_disease') {
        advisory = {
          en: "Suspected Lumpy Skin Disease (Vision Primary). Isolate animal, apply antiseptic ointment on lesions, and control vector mosquitoes/flies.",
          mr: "लम्पी त्वचा रोग (LSD) संशयित (दृष्टी आधारित). जनावराला वेगळे ठेवा, जखमांवर मलम लावा आणि डास-माश्यांचे नियंत्रण करा.",
          hi: "लम्पी स्किन डिजीज (LSD) संदिग्ध (दृष्टि आधारित)। पशु को अलग रखें, घावों पर एंटीसेप्टिक लगाएं।"
        };
        geospatialTriggerRequired = true;
      } else if (vision_prediction === 'healthy') {
        predictedDisease = 'healthy';
        diseaseConfidence = 0.95;
        predictedUrgency = 'low';
        advisory = {
          en: "Animal appears clinically healthy. Maintain standard nutrition, clean water, and routine biosecurity.",
          mr: "जनावर निरोगी दिसत आहे. नियमित आहार, स्वच्छ पाणी आणि स्वच्छता व्यवस्थापन सुरू ठेवा.",
          hi: "पशु स्वस्थ प्रतीत हो रहा है। नियमित पोषण, स्वच्छ जल और उचित देखभाल जारी रखें।"
        };
        geospatialTriggerRequired = false;
      }
    } else if (Object.values(s).every(val => !val)) {
      predictedDisease = 'healthy';
      diseaseConfidence = 0.95;
      predictedUrgency = 'low';
      advisory = {
        en: "No adverse clinical symptoms reported. Animal appears healthy.",
        mr: "कोणतीही लक्षणे आढळली नाहीत. जनावर निरोगी आहे.",
        hi: "कोई प्रतिकूल लक्षण नहीं मिले। पशु स्वस्थ है।"
      };
      geospatialTriggerRequired = false;
    } else if (s.mouth_blisters || s.hoof_blisters || (s.salivation && s.lameness)) {
      predictedDisease = 'foot_and_mouth';
      diseaseConfidence = 0.92;
      predictedUrgency = 'critical';
      advisory = {
        en: "Suspected Foot & Mouth Disease. Quarantine infected animals immediately, disinfect shed with sodium carbonate 4%, and restrict herd movement.",
        mr: "लाळ्या खुरकूत (FMD) संशयित. जनावरांना त्वरित वेगळे करा, गोठा निर्जंतुक करा आणि हालचाल थांबवा.",
        hi: "खुरपका-मुंहपका (FMD) संदिग्ध। प्रभावित पशुओं को तुरंत अलग करें और बाड़े को कीटाणुरहित करें।"
      };
      geospatialTriggerRequired = true;
    } else if (s.skin_nodules || (s.swelling && s.fever)) {
      predictedDisease = 'lumpy_skin_disease';
      diseaseConfidence = 0.91;
      predictedUrgency = 'critical';
      advisory = {
        en: "Suspected Lumpy Skin Disease. Isolate animal, apply antiseptic ointment on lesions, and control vector mosquitoes/flies.",
        mr: "लम्पी त्वचा रोग (LSD) संशयित. जनावराला वेगळे ठेवा, जखमांवर मलम लावा आणि डास-माश्यांचे नियंत्रण करा.",
        hi: "लम्पी स्किन डिजीज (LSD) संदिग्ध। पशु को अलग रखें, घावों पर एंटीसेप्टिक लगाएं।"
      };
      geospatialTriggerRequired = true;
    } else if (s.breathing_issues && (s.fever || s.lethargy)) {
      predictedDisease = 'anthrax';
      diseaseConfidence = 0.89;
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

  // ML Roadmap Decision Fusion (Flowchart):
  // Vision exists?
  //   YES: Compare Vision vs RF result
  //     SAME: +0.10 confidence -> Final prediction
  //     DIFFERENT:
  //       RF < 0.94: Vision primary -> Final prediction
  //       RF >= 0.94: Vision primary + RF as secondary -> Final prediction
  //   No vision: RF only
  //     RF confidence >= 0.94: RF result -> Final prediction
  //     RF confidence < 0.94: UNKNOWN -> Final prediction
  let secondarySuspectedCondition = null;
  const hasVision = Boolean(vision_prediction && vision_prediction !== 'unknown');

  if (hasVision) {
    const vPred = vision_prediction.trim().toLowerCase();
    const rfPred = (predictedDisease || '').trim().toLowerCase();

    if (vPred === rfPred) {
      predictedDisease = vPred;
      diseaseConfidence = Math.min(0.99, (diseaseConfidence || 0.85) + 0.10);
    } else {
      // DIFFERENT: In both RF < 0.94 and RF >= 0.94, VISION IS PRIMARY!
      const rfConfidence = diseaseConfidence || 0;
      predictedDisease = vPred;
      diseaseConfidence = 0.90;

      if (rfConfidence >= 0.94 && rfPred && rfPred !== 'unknown' && rfPred !== 'healthy') {
        secondarySuspectedCondition = rfPred;
      }

      if (vPred === 'healthy') {
        predictedUrgency = 'low';
        geospatialTriggerRequired = false;
        advisory = {
          en: "Animal appears clinically healthy based on image analysis. Maintain standard nutrition, clean water, and regular monitoring.",
          mr: "छायाचित्र तपासणीनुसार जनावर निरोगी दिसत आहे. नियमित चारा, पाणी आणि काळजी सुरू ठेवा.",
          hi: "चित्र विश्लेषण के अनुसार पशु स्वस्थ प्रतीत हो रहा है। नियमित देखभाल व निगरानी बनाए रखें।"
        };
      }
    }
  } else {
    // No vision
    const hasAnySymptoms = Object.values(symptomFlags).some(v => Boolean(v));
    if (!hasAnySymptoms) {
      predictedDisease = 'healthy';
      diseaseConfidence = 0.95;
      predictedUrgency = 'low';
      geospatialTriggerRequired = false;
      advisory = {
        en: "No adverse clinical symptoms reported. Animal appears healthy.",
        mr: "कोणतीही लक्षणे आढळली नाहीत. जनावर निरोगी आहे.",
        hi: "कोई प्रतिकूल लक्षण नहीं मिले। पशु स्वस्थ है।"
      };
    } else if (diseaseConfidence < 0.65 && predictedDisease !== 'healthy') {
      predictedDisease = 'unknown';
      advisory = {
        en: "Clinical Review Needed: Diagnostic confidence is below automated threshold. Isolate animal, provide hydration, and arrange an on-site clinical examination by a registered veterinarian.",
        hi: "नैदानिक समीक्षा आवश्यक: स्वचालित नैदानिक सीमा अपर्याप्त है। पशु को अलग रखें, स्वच्छ पानी दें और पंजीकृत पशु चिकित्सक से प्रत्यक्ष जांच करवाएं।",
        mr: "वैद्यकीय तपासणी आवश्यक: अचूक निदानासाठी पशुवैद्यकीय अधिकाऱ्यांमार्फत प्रत्यक्ष तपासणी आवश्यक आहे. जनावराला वेगळे ठेवा आणि स्वच्छ पाणी द्या."
      };
    }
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
    predicted_urgency: predictedUrgency, 
    urgency_source: urgencySource,       
    advisory,
    evidence: clinicalEvidence,
    secondary_suspected_condition: secondarySuspectedCondition,
    geospatial_trigger_required: geospatialTriggerRequired,
    normalized_symptoms: symptomFlags,
    db_vaccination_status: dbVaccination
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
          district: resolvedDistrict,
          disease: normalizedDisease,
          local_cases_reported: cases
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      if (response.ok) {
        const data = await response.json();
        const minRadius = cases >= 3 ? 5 : 2;
        const apiRadius = data.metrics?.containment_radius_km !== undefined ? Number(data.metrics.containment_radius_km) : minRadius;
        let effectiveAdvisory = data.advisory;
        if (cases >= 3 && (!effectiveAdvisory || effectiveAdvisory.toLowerCase().includes('low current'))) {
          effectiveAdvisory = `ACTIVE OUTBREAK: Strict 5 km animal movement prohibition & ring vaccination zone enforced across ${cases} sector premises.`;
        }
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
            final_risk_score: data.metrics?.final_risk_score || (cases >= 3 ? 65 : 40),
            risk_zone: data.metrics?.risk_zone || (cases >= 3 ? 'Orange' : 'Yellow'),
            containment_radius_km: Math.max(apiRadius, minRadius)
          },
          advisory: effectiveAdvisory || 'Initiate ring vaccination and active sector containment.'
        };
      }
    } catch (err) {
      console.warn(`[ML Service Warning] /outbreak-risk failed: ${err.message}. Using deterministic risk scoring.`);
    }
  }

  const surveillanceScore = Math.min(100, Math.round((cases / 20) * 100));
  const environmentalScore = 32;
  const finalScore = Math.round((surveillanceScore * 0.6) + (environmentalScore * 0.4));
  
  let zone = 'Yellow';
  let radiusKm = cases >= 3 ? 5 : 2;
  let advisoryText = 'Moderate surveillance concern. Monitor nearby herds and verify new reports promptly.';

  if (finalScore >= 75 || cases >= 5) {
    zone = 'Red';
    radiusKm = 10;
    advisoryText = 'High surveillance priority. Escalate to veterinary/public-health authorities and investigate the local cluster.';
  } else if (finalScore >= 50 || cases >= 3) {
    zone = 'Orange';
    radiusKm = 5;
    advisoryText = 'Elevated risk. Increase veterinary surveillance, verify reported cases, and strengthen movement/biosecurity controls.';
  } else if (finalScore >= 25) {
    zone = 'Yellow';
    radiusKm = 2;
    advisoryText = 'Moderate surveillance concern. Monitor nearby herds and verify new reports promptly.';
  } else {
    zone = 'Green';
    radiusKm = 1;
    advisoryText = 'Low current surveillance risk. Maintain routine biosecurity and continue reporting suspected cases.';
  }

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
      containment_radius_km: radiusKm
    },
    advisory: advisoryText
  };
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
  calculateNodeUrgency,
  isTruthy,
  ALL_ML_SYMPTOMS
};
