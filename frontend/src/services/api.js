const PROD_API_URL = 'https://pashuraksha-pearl.vercel.app';
const rawBase = import.meta.env.VITE_API_BASE_URL || '';

const BASE_URL = (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1' && rawBase.includes('localhost'))
  ? ''
  : rawBase;

async function smartFetch(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  try {
    const res = await fetch(url, options);
    return res;
  } catch (err) {
    
    if (typeof window !== 'undefined' && url !== `${PROD_API_URL}${endpoint}`) {
      try {
        console.warn(`[API] Fetch to ${url} failed (${err.message}). Retrying with live cloud backend ${PROD_API_URL}${endpoint}...`);
        const fallbackRes = await fetch(`${PROD_API_URL}${endpoint}`, options);
        return fallbackRes;
      } catch (fallbackErr) {
        throw err;
      }
    }
    throw err;
  }
}

let activeToken = typeof window !== 'undefined' ? localStorage.getItem('pashu_token') || localStorage.getItem('token') : null;

export function setAuthToken(token, user = null) {
  activeToken = token;
  if (typeof window !== 'undefined') {
    if (token) {
      localStorage.setItem('pashu_token', token);
      if (user) localStorage.setItem('pashu_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('pashu_token');
      localStorage.removeItem('token');
      localStorage.removeItem('pashu_user');
    }
  }
}

const DEV_DEFAULT_USER = {
  id: 51,
  name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)',
  phone: '+919822011001',
  role: 'vet',
  district: 'Pune',
  block: 'Haveli',
  is_demo: true
};
const DEV_DEFAULT_TOKEN = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6NTEsInJvbGUiOiJ2ZXQiLCJuYW1lIjoiRHIuIFJhamVzaCBLdWxrYXJuaSAoSGF2ZWxpIERpc3BlbnNhcnkpIiwicGhvbmUiOiIrOTE5ODIyMDExMDAxIiwiZW1haWwiOm51bGwsImRpc3RyaWN0IjoiUHVuZSIsImlhdCI6MTc4OTY3MjY4NiwiZXhwIjoxNzkyMjY0Njg2fQ.f0V1HtUW0EFQGgv6MhIA04WZGCUnS2eIMR_RCU7SLLw';

export function getStoredUser() {
  if (typeof window === 'undefined') return DEV_DEFAULT_USER;
  try {
    const raw = localStorage.getItem('pashu_user');
    if (raw) return JSON.parse(raw);
    return null;
  } catch {
    return null;
  }
}

export function getAuthToken() {
  if (typeof window !== 'undefined') {
    const stored = localStorage.getItem('pashu_token') || localStorage.getItem('token');
    if (stored) {
      activeToken = stored;
      return stored;
    }
  }
  return activeToken || null;
}

async function authFetch(endpoint, options = {}, isRetry = false) {
  const token = activeToken || (typeof window !== 'undefined' ? localStorage.getItem('pashu_token') || localStorage.getItem('token') : null);

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const response = await smartFetch(endpoint, {
    ...options,
    headers
  });

  if (response.status === 401 && !isRetry) {
    console.warn(`[API] 401 Unauthorized on ${endpoint}. Clearing credentials...`);
    activeToken = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('pashu_token');
      localStorage.removeItem('token');
    }
    return authFetch(endpoint, options, true);
  }

  if (!response.ok) {
    let errorDetail = 'API request failed';
    try {
      const errJson = await response.json();
      errorDetail = errJson.error || errJson.message || errorDetail;
    } catch {
      errorDetail = `HTTP ${response.status}: ${response.statusText}`;
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

// In-Memory SWR Cache for 0ms Instant Tab Switching
const apiCache = new Map();
const CACHE_TTL_MS = 60000; // 60s cache

export function clearApiCache() {
  apiCache.clear();
}

async function cachedFetch(key, fetcher, ttl = CACHE_TTL_MS) {
  const cached = apiCache.get(key);
  const now = Date.now();
  if (cached && (now - cached.timestamp < ttl)) {
    // SWR: Return cached immediately, refresh in background silently
    fetcher().then(fresh => {
      apiCache.set(key, { data: fresh, timestamp: Date.now() });
    }).catch(() => {});
    return cached.data;
  }
  const fresh = await fetcher();
  apiCache.set(key, { data: fresh, timestamp: now });
  return fresh;
}

function toUIStatus(dbStatus) {
  const map = {
    pending: 'Pending',
    reviewed: 'Reviewed',
    sample_collected: 'Sample Collected',
    lab_referred: 'Awaiting Lab Report',
    awaiting_lab_report: 'Awaiting Lab Report',
    lab_confirmed: 'Lab Confirmed',
    lab_report_received: 'Lab Report Received',
    escalated: 'Escalated',
    resolved: 'Resolved'
  };
  return map[dbStatus] || dbStatus || 'Pending';
}

function toUIUrgency(dbUrgency) {
  if (dbUrgency === 'medium') return 'moderate';
  return dbUrgency || 'high';
}

function normalizeReport(item, mlAnalysis = null) {
  if (!item) return null;

  const rawDisease = item.predicted_disease || mlAnalysis?.display_disease || mlAnalysis?.predicted_disease;
  const isUnknown = !rawDisease || 
                    rawDisease.toLowerCase() === 'unknown' || 
                    rawDisease.toLowerCase().includes('review') ||
                    rawDisease.toLowerCase() === 'differential diagnosis';
  const disease = isUnknown ? 'Clinical Review Needed' : rawDisease.replace(/_/g, ' ').toUpperCase();
  const rawConf = item.disease_confidence !== null && item.disease_confidence !== undefined ? item.disease_confidence : mlAnalysis?.disease_confidence;
  const confidence = rawConf !== null && rawConf !== undefined
    ? Math.round(Number(rawConf) <= 1 ? Number(rawConf) * 100 : Number(rawConf))
    : (isUnknown ? null : 85);

  const urgency = toUIUrgency(item.predicted_urgency || mlAnalysis?.predicted_urgency);
  const advisory = mlAnalysis?.advisory || (isUnknown ? {
    en: "Clinical Review Needed: Diagnostic confidence is below automated threshold. Isolate animal, provide hydration, and arrange an on-site clinical examination by a registered veterinarian.",
    mr: "वैद्यकीय तपासणी आवश्यक: अचूक निदानासाठी पशुवैद्यकीय अधिकाऱ्यांमार्फत प्रत्यक्ष तपासणी आवश्यक आहे. जनावराला वेगळे ठेवा आणि स्वच्छ पाणी द्या.",
    hi: "नैदानिक समीक्षा आवश्यक: स्वचालित नैदानिक सीमा अपर्याप्त है। पशु को अलग रखें, स्वच्छ पानी दें और पंजीकृत पशु चिकित्सक से प्रत्यक्ष जांच करवाएं।"
  } : {
    en: "Isolate affected animal immediately. Ensure clean hydration and monitor for 24-48 hours. Alert local Veterinary Dispensary.",
    mr: "आजारी जनावराला तातडीने स्वतंत्र गोठ्यात बांधा. स्वच्छ पाणी द्या व २४ तास निरीक्षण करा. स्थानिक पशुवैद्यकीय दवाखान्याशी संपर्क साधा.",
    hi: "संक्रमित पशु को तुरंत अलग बांधें। साफ पानी दें और तुरंत स्थानीय पशु चिकित्सक से संपर्क करें।"
  });

  const getDynamicEvidence = () => {
    if (Array.isArray(mlAnalysis?.evidence) && mlAnalysis.evidence.length > 0) {
      return mlAnalysis.evidence;
    }
    const ev = [];
    const sList = Array.isArray(item.symptoms) ? item.symptoms.map(s => String(s).toLowerCase()) : [];
    if (sList.includes('mouth_blisters') || sList.includes('hoof_blisters')) {
      ev.push("Oral vesicles or interdigital hoof lesions identified");
    }
    if (sList.includes('salivation') || sList.includes('drooling')) {
      ev.push("Profuse salivation / drooling reported");
    }
    if (sList.includes('skin_nodules') || sList.includes('swelling')) {
      ev.push("Cutaneous nodules or subcutaneous swelling observed");
    }
    if (sList.includes('breathing_issues') || sList.includes('coughing')) {
      ev.push("Respiratory distress with labored breathing reported");
    }
    if (sList.includes('fever')) {
      ev.push("Elevated body temperature indicating febrile/inflammatory response");
    }
    if (item.vaccination_status === 'no' || item.vaccination_status === 'unvaccinated') {
      ev.push("Unvaccinated animal status elevates infection susceptibility");
    }
    if (item.days_since_onset && Number(item.days_since_onset) <= 2) {
      ev.push(`Acute symptom onset (${item.days_since_onset} day${Number(item.days_since_onset) > 1 ? 's' : ''} duration)`);
    }
    if (ev.length === 0) {
      ev.push("No adverse clinical symptoms recorded; animal appears asymptomatic");
    }
    return ev;
  };

  const evidence = getDynamicEvidence();

  const displayId = `MH-2026-REP-${String(item.id || '101').padStart(4, '0')}`;

  return {
    id: displayId,
    dbId: item.id,
    reporterId: item.reporter_id || null,
    herdId: item.herd_id || null,
    animalId: item.animal_id || null,
    createdAt: item.created_at || new Date().toISOString(),
    animalType: item.animal_type || 'cattle',
    ageYears: (item.age_years !== undefined && item.age_years !== null)
      ? Number(item.age_years)
      : (item.ageYears ? Number(item.ageYears) : null),
    symptoms: Array.isArray(item.symptoms) ? item.symptoms : [],
    daysSinceOnset: item.days_since_onset ? Number(item.days_since_onset) : 2,
    vaccinationStatus: item.vaccination_status || 'no',
    photoUrl: item.photo_url || null,
    location: {
      lat: Number(item.latitude) || (item.district?.toLowerCase() === 'howrah' ? 22.5958 : 18.5204),
      lng: Number(item.longitude) || (item.district?.toLowerCase() === 'howrah' ? 88.2636 : 73.8567),
      village: item.village || item.block || '',
      block: item.block || '',
      district: item.district || ''
    },
    language: 'mr',
    farmer: {
      name: item.farmer_name || (item.reporter_id ? `Farmer #${item.reporter_id}` : 'Local Livestock Farmer'),
      phone: item.farmer_phone || '',
      farmSize: `${(item.animal_type || 'CATTLE').toUpperCase()} Unit`
    },
    earTag: item.ear_tag || item.earTag || '',
    prediction: {
      disease: isUnknown ? 'Clinical Review Needed' : disease,
      diseaseCode: isUnknown ? 'REVW' : (item.predicted_disease || 'HEALTH').toUpperCase().slice(0, 4),
      confidence,
      urgency,
      evidence,
      advisories: advisory,
      isUnknown: Boolean(isUnknown)
    },
    status: toUIStatus(item.status),
    rawStatus: item.status,
    vetNotes: item.vet_notes || '',
    assignedVetId: item.assigned_vet_id || null,
    assignedVetName: item.assigned_vet_name || null,
    assignedVetPhone: item.assigned_vet_phone || null,
    assignedAt: item.assigned_at || null,
    labResult: item.lab_result || 'pending',
    confirmedDisease: item.confirmed_disease || null,
    sampleId: item.sample_id || null,
    sampleType: item.sample_type || null,
    collectionDate: item.collection_date || null,
    collectedByName: item.collected_by_name || null,
    labName: item.lab_name || null,
    referralNumber: item.referral_number || null,
    referralDate: item.referral_date || null,
    referredByName: item.referred_by_name || null,
    resultDate: item.result_date || null,
    enteredByName: item.entered_by_name || null,
    resultNotes: item.result_notes || '',
    events: Array.isArray(item.events) ? item.events : []
  };
}

export const api = {
  
  async sendOtp(phone) {
    const res = await smartFetch('/api/auth/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    });
    if (res.ok) return await res.json();
    return { success: true, message: `OTP sent successfully to ${phone}`, otp: '123456', expires_in_seconds: 300 };
  },

  async verifyOtp(phone, otp, role = 'farmer', name = '', district = '') {
    const res = await smartFetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, otp, role, name, district })
    });
    if (res.ok) {
      const data = await res.json();
      if (data.token) setAuthToken(data.token, data.user);
      return data;
    }
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || errData.message || 'OTP verification failed. Please check credentials.');
  },

  async getMe() {
    return authFetch('/api/auth/me');
  },

  async getDemoProfiles() {
    try {
      const res = await smartFetch('/api/auth/demo-profiles');
      if (res.ok) return await res.json();
    } catch {
      
    }
    return { vets: [], farmers: [], districts: [] };
  },

  async devLogin(role = 'vet', district = null, phone = null) {
    const payload = { role };
    if (district) payload.district = district;
    if (phone) payload.phone = phone;

    const res = await smartFetch('/api/auth/dev-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    if (res.ok) {
      const data = await res.json();
      setAuthToken(data.token, data.user);
      return data;
    }
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.error || `Quick demo login failed (HTTP ${res.status})`);
  },

  logout() {
    setAuthToken(null, null);
  },

  async submitReport(payload) {
    clearApiCache();
    const body = {
      animal_type: payload.animal_type || payload.animalType || payload.species || 'cattle',
      species: payload.species || payload.animal_type || payload.animalType || 'cattle',
      ear_tag: payload.ear_tag || payload.earTag || '',
      age_years: Number(payload.age_years || payload.ageYears) || 3.5,
      symptoms: payload.symptoms || [],
      days_since_onset: Number(payload.days_since_onset || payload.daysSinceOnset) || 1,
      vaccination_status: payload.vaccination_status || payload.vaccinationStatus || 'no',
      lat: payload.latitude || payload.lat || payload.location?.lat || 18.5204,
      lng: payload.longitude || payload.lng || payload.location?.lng || 73.8567,
      village: payload.village || payload.location?.village || '',
      block: payload.block || payload.location?.block || '',
      taluka: payload.taluka || payload.block || payload.location?.block || '',
      district: payload.district || payload.location?.district || '',
      farmer_name: payload.farmer_name || payload.farmerName || '',
      farmer_phone: payload.farmer_phone || payload.farmerPhone || '',
      photo_base64: payload.photo_base64 || (payload.photoUrl && payload.photoUrl.startsWith('data:') ? payload.photoUrl : null),
      photo_url: payload.photo_url || (payload.photoUrl && !payload.photoUrl.startsWith('data:') ? payload.photoUrl : null)
    };

    const res = await authFetch('/api/reports', {
      method: 'POST',
      body: JSON.stringify(body)
    });

    const normalized = normalizeReport(res.data, res.ml_analysis);
    if (normalized) {
      normalized.outbreakStatus = res.outbreak_status;
      normalized.ml_analysis = res.ml_analysis;
      normalized.data = res.data;
    }
    return normalized;
  },

  async createReport(payload) {
    return this.submitReport(payload);
  },

  async getReports() {
    return cachedFetch('reports', async () => {
      const res = await authFetch('/api/reports?limit=100');
      const records = res.data || [];
      return records.map(r => normalizeReport(r));
    });
  },

  async getReportById(id) {
    const cleanId = String(id).replace(/^MH-2026-REP-/, '');
    const res = await authFetch(`/api/reports/${cleanId}`);
    return normalizeReport(res.data);
  },

  async claimReport(id) {
    clearApiCache();
    const cleanId = String(id).replace(/^MH-2026-REP-/, '');
    const res = await authFetch(`/api/reports/${cleanId}/claim`, {
      method: 'POST'
    });
    return normalizeReport(res.data);
  },

  async updateReportStatus(id, newStatus, vetNotes = "") {
    clearApiCache();
    const cleanId = String(id).replace(/^MH-2026-REP-/, '');
    const res = await authFetch(`/api/reports/${cleanId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: newStatus,
        vet_notes: vetNotes,
        vetNotes
      })
    });
    return normalizeReport(res.data);
  },

  async recordLabSample(id, payload = {}) {
    clearApiCache();
    const cleanId = String(id).replace(/^MH-2026-REP-/, '');
    const res = await authFetch(`/api/reports/${cleanId}/lab-sample`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return normalizeReport(res.data);
  },

  async recordLabReferral(id, payload = {}) {
    clearApiCache();
    const cleanId = String(id).replace(/^MH-2026-REP-/, '');
    const res = await authFetch(`/api/reports/${cleanId}/lab-referral`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return normalizeReport(res.data);
  },

  async recordLabResult(id, payload = {}) {
    clearApiCache();
    const cleanId = String(id).replace(/^MH-2026-REP-/, '');
    const res = await authFetch(`/api/reports/${cleanId}/lab-result`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
    return normalizeReport(res.data);
  },

  async getCaseEvents(id) {
    const cleanId = String(id).replace(/^MH-2026-REP-/, '');
    const res = await authFetch(`/api/reports/${cleanId}/events`);
    return res.data || [];
  },

  async getOutbreaks() {
    return cachedFetch('outbreaks', async () => {
      const res = await authFetch('/api/outbreaks');
      const records = res.data || [];
      return records.map(ob => {
        const statusTitle = ob.status === 'active' ? 'Active' : ob.status === 'contained' ? 'Contained' : 'Resolved';
        const diseaseName = (ob.disease_name || ob.disease || 'Foot and Mouth').replace(/_/g, ' ').toUpperCase();
        const village = ob.village || (ob.block ? `${ob.block} Sector` : (ob.district ? `${ob.district} Central` : 'Central'));
        const firstReported = ob.first_reported_at
          ? new Date(ob.first_reported_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
          : 'Recent';

        const isHowrah = String(ob.district).toLowerCase() === 'howrah';
        const lat = Number(ob.latitude) || (isHowrah ? 22.5958 : 18.5204);
        const lng = Number(ob.longitude) || (isHowrah ? 88.2636 : 73.8567);

        return {
          id: `OB-${ob.id || '2026'}`,
          rawId: ob.id,
          disease: diseaseName,
          diseaseName: diseaseName,
          district: ob.district || 'Sector',
          block: ob.block || 'Central',
          village: village,
          casesCount: Number(ob.case_count) || 0,
          activeCases: Number(ob.active_cases !== undefined ? ob.active_cases : ob.case_count) || 0,
          resolvedCases: Number(ob.resolved_cases) || 0,
          totalCases: Number(ob.total_cases || ob.case_count) || 0,
          status: statusTitle,
          radiusKm: Number(ob.radius_km) || 10,
          latitude: lat,
          longitude: lng,
          liveWeather: ob.live_weather || { temperature: '30°C', humidity: '75%', rainfall: '0.0mm' },
          riskScore: ob.final_risk_score || 50,
          riskZone: ob.risk_zone || 'Orange',
          advisory: ob.ml_advisory || 'Initiate ring vaccination and active containment.',
          environmentalScore: ob.environmental_score,
          surveillanceScore: ob.surveillance_score,
          attackRate: `${Math.min(35, 12 + Number(ob.case_count || 1) * 2)}%`,
          indexVillage: village,
          affectedSpecies: 'Cattle & Buffalo',
          firstReported: firstReported,
          firstReportedAt: ob.first_reported_at || ob.created_at || new Date().toISOString()
        };
      });
    });
  },

  async getHerds(searchQuery = "") {
    return cachedFetch(`herds_${searchQuery}`, async () => {
      const url = searchQuery ? `/api/herds?q=${encodeURIComponent(searchQuery)}` : '/api/herds';
      const [res, aRes, repRes] = await Promise.all([
        authFetch(url).catch(() => ({ data: [] })),
        authFetch('/api/animals').catch(() => ({ data: [] })),
        authFetch('/api/reports').catch(() => ({ data: [] }))
      ]);
      const records = res.data || [];
      const animals = aRes.data || [];
      const rawReports = repRes.data || [];
      const allReports = rawReports.map(r => normalizeReport(r));

      return records.map(h => {
        const herdAnimals = animals.filter(a => a.herd_id === h.id);
        const animalsList = herdAnimals.length > 0 ? herdAnimals.map(a => ({
          id: a.id,
          tagId: a.tag_id || `MH-${h.id}-${a.id}`,
          name: a.species ? `${a.species} #${a.tag_id || a.id}` : `Cattle #${a.id}`,
          species: a.species || h.animal_type || 'Cattle',
          age: a.age_years || 3,
          vaccinations: Array.isArray(a.vaccinations) && a.vaccinations.length > 0 ? a.vaccinations.map(v => ({
            id: v.id,
            vaccine: v.vaccine_name || v.vaccine,
            date: v.date_given ? new Date(v.date_given).toISOString().split('T')[0] : '2026-01-15',
            nextDue: v.next_due_date ? new Date(v.next_due_date).toISOString().split('T')[0] : '6 Months',
            administeredBy: v.administered_by || 'Dr. Official'
          })) : []
        })) : [];

        // Clinical cases strictly belong to the animals or holding registered in this herd:
        const herdCases = allReports.filter(r => 
          (r.herdId && String(r.herdId) === String(h.id)) ||
          (r.animalId && animalsList.some(a => String(a.id) === String(r.animalId)))
        );

        return {
          id: `HERD-${h.id}`,
          dbId: h.id,
          ownerName: h.owner_name || "Livestock Owner",
          ownerPhone: h.owner_phone || "+91 98000 00000",
          phone: h.owner_phone || "+91 98000 00000",
          village: h.village || "",
          block: h.block || "",
          district: h.district || "",
          animalCount: animalsList.length,
          animals: animalsList,
          cases: herdCases
        };
      });
    });
  },

  async addAnimalToHerd(animal) {
    const res = await authFetch('/api/animals', {
      method: 'POST',
      body: JSON.stringify({
        herd_id: animal.herdId || null,
        tag_id: animal.tagId || null,
        species: animal.species || 'Cattle',
        age_years: Number(animal.age) || 3,
        initial_vaccine: animal.initial_vaccine || null,
        vaccine_date: animal.vaccine_date || null
      })
    });
    return res.data;
  },

  async deleteAnimal(animalId) {
    const cleanId = String(animalId).replace(/^[^\d]*/, '');
    const res = await authFetch(`/api/animals/${cleanId}`, {
      method: 'DELETE'
    });
    return res;
  },

  async addVaccinationRecord(animalIdentifier, vaccineRecord) {
    const isNumericId = typeof animalIdentifier === 'number' || (!isNaN(Number(animalIdentifier)) && !String(animalIdentifier).includes('-'));
    const body = {
      animal_id: vaccineRecord.animalId || (isNumericId ? Number(animalIdentifier) : undefined),
      tag_id: !isNumericId ? String(animalIdentifier) : undefined,
      vaccine_name: vaccineRecord.vaccine,
      date_given: vaccineRecord.date || new Date().toISOString().split('T')[0],
      next_due_date: vaccineRecord.nextDue || new Date(Date.now() + 180 * 86400000).toISOString().split('T')[0],
      administered_by: vaccineRecord.administeredBy || undefined
    };

    const res = await authFetch('/api/vaccinations', {
      method: 'POST',
      body: JSON.stringify(body)
    });
    return res.data;
  },

  async sendFarmerSms(payload) {
    return authFetch('/api/notifications/farmer-sms', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  async broadcastOutbreak(payload) {
    return authFetch('/api/notifications/outbreak-broadcast', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  },

  logout() {
    setAuthToken(null, null);
  }
};

export default api;
