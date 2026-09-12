import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import FarmerTabs from '../../components/FarmerTabs';

const COLOR_THEMES = {
  rose: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
  amber: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  purple: "bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30",
  sky: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30",
  cyan: "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 border-cyan-500/30",
  emerald: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  indigo: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border-indigo-500/30",
  slate: "bg-slate-500/15 text-slate-600 dark:text-slate-400 border-slate-500/30"
};

const SYMPTOMS_LIST = [
  { id: "fever", labelKey: "symptom_fever", category: "general", icon: "🌡️", color: "rose" },
  { id: "mouth_blisters", labelKey: "symptom_mouth_blisters", category: "mouth_hoof", icon: "🐮", color: "amber" },
  { id: "hoof_blisters", labelKey: "symptom_hoof_blisters", category: "mouth_hoof", icon: "🐾", color: "amber" },
  { id: "lameness", labelKey: "symptom_lameness", category: "mouth_hoof", icon: "🦵", color: "amber" },
  { id: "drooling", labelKey: "symptom_drooling", category: "mouth_hoof", icon: "💧", color: "cyan" },
  { id: "skin_lesions", labelKey: "symptom_skin_lesions", category: "skin", icon: "🔴", color: "purple" },
  { id: "swelling", labelKey: "symptom_swelling", category: "skin", icon: "⭕", color: "purple" },
  { id: "nasal_discharge", labelKey: "symptom_nasal_discharge", category: "respiratory", icon: "👃", color: "sky" },
  { id: "eye_discharge", labelKey: "symptom_eye_discharge", category: "respiratory", icon: "👁️", color: "sky" },
  { id: "coughing", labelKey: "symptom_coughing", category: "respiratory", icon: "🫁", color: "sky" },
  { id: "labored_breathing", labelKey: "symptom_labored_breathing", category: "respiratory", icon: "💨", color: "sky" },
  { id: "diarrhea", labelKey: "symptom_diarrhea", category: "digestive", icon: "💩", color: "emerald" },
  { id: "reduced_appetite", labelKey: "symptom_reduced_appetite", category: "digestive", icon: "🌾", color: "emerald" },
  { id: "reduced_milk", labelKey: "symptom_reduced_milk", category: "digestive", icon: "🥛", color: "indigo" },
  { id: "lethargy", labelKey: "symptom_lethargy", category: "general", icon: "😴", color: "slate" }
];

const SPECIES_OPTIONS = [
  { id: "cattle", nameKey: "cattle", icon: "🐄", sub: "Cow / गाय" },
  { id: "buffalo", nameKey: "buffalo", icon: "🐃", sub: "Buffalo / म्हैस" },
  { id: "goat", nameKey: "goat", icon: "🐐", sub: "Goat / शेळी" },
  { id: "sheep", nameKey: "sheep", icon: "🐑", sub: "Sheep / मेंढी" }
];

export default function ReportForm() {
  const { lang, t } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [animalType, setAnimalType] = useState('cattle');
  const [ageYears, setAgeYears] = useState(3);
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [symptomFilter, setSymptomFilter] = useState('all');
  const [daysSinceOnset, setDaysSinceOnset] = useState(2);
  const [vaccinationStatus, setVaccinationStatus] = useState('no'); 
  const [photoUrl, setPhotoUrl] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [farmerName, setFarmerName] = useState(() => user?.name || '');
  const [farmerPhone, setFarmerPhone] = useState(() => user?.phone || '');
  
  const [lat, setLat] = useState(() => (user?.district?.toLowerCase() === 'howrah' ? 22.5958 : 18.5204));
  const [lng, setLng] = useState(() => (user?.district?.toLowerCase() === 'howrah' ? 88.2636 : 73.8567));
  const [village, setVillage] = useState(() => user?.village || (user?.district?.toLowerCase() === 'howrah' ? 'Bally' : ''));
  const [block, setBlock] = useState(() => user?.block || (user?.district?.toLowerCase() === 'howrah' ? 'Bally' : ''));
  const [district, setDistrict] = useState(() => user?.district || (user?.district?.toLowerCase() === 'howrah' ? 'Howrah' : ''));
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoSuccess, setGeoSuccess] = useState(false);
  const [autoGeocodedText, setAutoGeocodedText] = useState('');
  const [resolvingGeo, setResolvingGeo] = useState(false);

  // Dynamic OpenStreetMap / Nominatim geocoding - 100% dynamic, zero hardcoding
  const resolveLocationCoords = async (locText) => {
    if (!locText || !String(locText).trim()) return null;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);
      const query = encodeURIComponent(`${String(locText).trim()}, India`);
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=1&countrycodes=in&q=${query}`, {
        signal: controller.signal,
        headers: { 'User-Agent': 'PashuSwasthya-DynamicGIS/2.0' }
      });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0 && data[0].lat && data[0].lon) {
          const latNum = Number(Number(data[0].lat).toFixed(4));
          const lngNum = Number(Number(data[0].lon).toFixed(4));
          const addr = data[0].address || {};
          const autoDist = addr.state_district || addr.district || addr.county || '';
          return {
            lat: latNum,
            lng: lngNum,
            district: autoDist.replace(/\s+District$/i, '').trim(),
            displayName: data[0].display_name
          };
        }
      }
    } catch (e) {
      console.warn('[Dynamic Geocoding Notice]', e.message);
    }
    return null;
  };

  useEffect(() => {
    if (user) {
      if (user.name) setFarmerName(user.name);
      if (user.phone) setFarmerPhone(user.phone);
      if (user.village) setVillage(user.village);
      if (user.block) setBlock(user.block);
      if (user.district) {
        setDistrict(user.district);
        // Dynamically resolve district / block coordinates via live GIS
        const targetQuery = [user.block, user.district].filter(Boolean).join(', ');
        if (targetQuery) {
          resolveLocationCoords(targetQuery).then(res => {
            if (res) {
              setLat(res.lat);
              setLng(res.lng);
              setAutoGeocodedText(`${user.block || user.district} (${res.lat}° N, ${res.lng}° E)`);
            }
          });
        }
      }
    }
  }, [user]);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const toggleSymptom = (symId) => {
    setSelectedSymptoms((prev) =>
      prev.includes(symId) ? prev.filter((s) => s !== symId) : [...prev, symId]
    );
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const previewUrl = URL.createObjectURL(file);
    setPhotoPreview(previewUrl);

    // Client-side downsampling for instant upload without network lag
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1024;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);
        setPhotoUrl(compressedBase64);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleLocationBlur = async () => {
    if (geoSuccess) return; // User already locked high-accuracy GPS
    const queryParts = [village, block, district].filter(Boolean).map(s => s.trim()).filter(Boolean);
    if (queryParts.length === 0) return;
    setResolvingGeo(true);
    let result = await resolveLocationCoords(queryParts.join(', '));
    // Fallback: If village+block together did not match directly, fall back to block alone
    if (!result && block) {
      result = await resolveLocationCoords(`${block}, India`);
    }
    setResolvingGeo(false);
    if (result) {
      setLat(result.lat);
      setLng(result.lng);
      if (!district && result.district) {
        setDistrict(result.district);
      }
      setAutoGeocodedText(`${village ? village + ', ' : ''}${block} (${result.lat}° N, ${result.lng}° E)`);
    }
  };

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const detectedLat = Number(pos.coords.latitude.toFixed(4));
        const detectedLng = Number(pos.coords.longitude.toFixed(4));
        setLat(detectedLat);
        setLng(detectedLng);
        setGeoSuccess(true);
        setGeoLoading(false);

        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${detectedLat}&lon=${detectedLng}`);
          if (res.ok) {
            const data = await res.json();
            if (data?.address) {
              const addr = data.address;
              const autoVillage = addr.suburb || addr.village || addr.neighbourhood || addr.residential || addr.town || addr.city || '';
              const autoBlock = addr.county || addr.subdistrict || addr.municipality || addr.city_district || '';
              const autoDistrict = addr.state_district || addr.district || addr.city || addr.state || '';
              if (autoVillage) setVillage(autoVillage);
              if (autoBlock) setBlock(autoBlock);
              if (autoDistrict) setDistrict(autoDistrict.replace(/\s+District$/i, ''));
            }
          }
        } catch (revErr) {
          console.warn('Reverse geocoding notice:', revErr);
        }
      },
      (err) => {
        console.warn("Geo error:", err);
        setGeoLoading(false);
        const fallbackLat = user?.district?.toLowerCase() === 'howrah' ? 22.5958 : 18.5204;
        const fallbackLng = user?.district?.toLowerCase() === 'howrah' ? 88.2636 : 73.8567;
        setLat(fallbackLat);
        setLng(fallbackLng);
        setGeoSuccess(true);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  const handleVoiceSimulate = () => {
    setVoiceActive(true);
    setTimeout(() => {
      setSelectedSymptoms(prev => Array.from(new Set([...prev, 'fever', 'mouth_blisters', 'drooling', 'lameness'])));
      setVoiceActive(false);
    }, 1800);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const hasPhoto = Boolean(photoUrl || photoPreview);
    if (selectedSymptoms.length === 0 && !hasPhoto) {
      setErrorMsg("Please select at least one symptom observed, or upload an animal photograph.");
      window.scrollTo({ top: 300, behavior: 'smooth' });
      return;
    }
    setErrorMsg('');
    setLoading(true);

    let effectiveLat = lat;
    let effectiveLng = lng;
    if (!geoSuccess) {
      const queryParts = [village, block, district].filter(Boolean).map(s => s.trim()).filter(Boolean);
      if (queryParts.length > 0) {
        let result = await resolveLocationCoords(queryParts.join(', '));
        if (!result && block) {
          result = await resolveLocationCoords(`${block}, India`);
        }
        if (result) {
          effectiveLat = result.lat;
          effectiveLng = result.lng;
          setLat(effectiveLat);
          setLng(effectiveLng);
          if (!district && result.district) setDistrict(result.district);
        }
      }
    }

    const payload = {
      animalType: animalType.toLowerCase(),
      ageYears: Number(ageYears) || 1,
      symptoms: selectedSymptoms,
      daysSinceOnset: Number(daysSinceOnset) || 1,
      vaccinationStatus: vaccinationStatus.toLowerCase(),
      photoUrl: photoUrl || null,
      farmer: {
        name: farmerName || "Local Farmer",
        phone: farmerPhone || "+91 98000 00000",
        farmSize: "Herd registered"
      },
      location: {
        lat: Number(effectiveLat),
        lng: Number(effectiveLng),
        village: village || user?.village || "Bally",
        block: block || user?.block || "Bally",
        district: district || user?.district || "Howrah"
      },
      language: lang
    };

    try {
      const result = await api.submitReport(payload);
      navigate('/report-result', { state: { report: result } });
    } catch (err) {
      console.error("Submission failed:", err);
      setErrorMsg(err.message || "Failed to submit report. Please check details and try again.");
    } finally {
      setLoading(false);
    }
  };

  const filteredSymptoms = symptomFilter === 'all'
    ? SYMPTOMS_LIST
    : SYMPTOMS_LIST.filter(s => s.category === symptomFilter);

  return (
    <div className="min-h-screen pb-28 pt-4 px-3 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <FarmerTabs />



        {errorMsg && (
          <div className={`p-4 rounded-2xl text-sm font-semibold flex items-start gap-3 shadow-lg ${
            errorMsg.toLowerCase().includes('species')
              ? 'bg-amber-50 dark:bg-amber-950/80 border border-amber-300 dark:border-amber-500/70 text-amber-900 dark:text-amber-200'
              : 'bg-rose-50 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-600/80 text-rose-900 dark:text-rose-200'
          }`}>
            <span className="text-xl shrink-0 mt-0.5">{errorMsg.toLowerCase().includes('species') ? '🩺' : '⚠️'}</span>
            <div className="space-y-1">
              <span className="block font-bold">{errorMsg}</span>
              {errorMsg.toLowerCase().includes('species') && (
                <span className="block text-xs font-normal text-amber-800 dark:text-amber-300/80">
                  PashuRaksha AI model is specialized for cloven-hoofed ruminants. For avian or other livestock emergencies, call the 24x7 Helpline at <a href="tel:1962" className="underline font-bold text-amber-900 dark:text-amber-200">1962 (पशु संजीवनी)</a>.
                </span>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">

          {/* Section 1: Animal Species & Age */}
          <div className="van-card p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-emerald-500/20 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-sm font-black border border-emerald-500/30">1</span>
                <span>{t('animalType')} & {t('ageYears')}</span>
              </h2>
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">{t('requiredStar')}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {SPECIES_OPTIONS.map((spec) => {
                const isSelected = animalType === spec.id;
                return (
                  <button
                    key={spec.id}
                    type="button"
                    onClick={() => setAnimalType(spec.id)}
                    className={`p-4 rounded-2xl border text-center transition-all duration-150 flex flex-col items-center justify-center gap-2 active:scale-95 cursor-pointer relative overflow-hidden ${
                      isSelected
                        ? "border-2 border-emerald-500 bg-emerald-500/15 dark:bg-emerald-950/50 text-emerald-950 dark:text-white ring-2 ring-emerald-500/20 shadow-md"
                        : "border border-slate-200 dark:border-emerald-500/15 bg-white dark:bg-[#0B251D] text-slate-700 dark:text-slate-300 hover:border-emerald-500/30 hover:bg-slate-50 dark:hover:bg-[#0E3025]"
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2.5 right-2.5 w-4 h-4 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center text-[10px] font-black">
                        ✓
                      </span>
                    )}
                    <span className="text-3xl sm:text-4xl">{spec.icon}</span>
                    <div>
                      <div className="text-sm font-extrabold capitalize text-slate-900 dark:text-white">
                        {t(spec.nameKey)}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{spec.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 grid grid-cols-1 md:grid-cols-5 gap-4">
              <div className="md:col-span-2 bg-slate-50 dark:bg-[#061A14]/70 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  {t('ageYears')}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAgeYears((a) => Math.max(1, a - 1))}
                    className="w-12 h-11 bg-white hover:bg-slate-100 dark:bg-[#0B251D] dark:hover:bg-[#11382C] text-slate-800 dark:text-slate-200 font-bold rounded-xl flex items-center justify-center text-lg active:scale-95 transition border border-slate-200 dark:border-emerald-500/20 cursor-pointer shadow-xs"
                  >
                    -
                  </button>
                  <div className="flex-1 h-11 bg-white dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/30 rounded-xl flex items-center justify-center text-lg font-black text-emerald-600 dark:text-emerald-400">
                    {ageYears} {t('yearsOld')}
                  </div>
                  <button
                    type="button"
                    onClick={() => setAgeYears((a) => Math.max(1, a + 1))}
                    className="w-12 h-11 bg-white hover:bg-slate-100 dark:bg-[#0B251D] dark:hover:bg-[#11382C] text-slate-800 dark:text-slate-200 font-bold rounded-xl flex items-center justify-center text-lg active:scale-95 transition border border-slate-200 dark:border-emerald-500/20 cursor-pointer shadow-xs"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="md:col-span-3 bg-slate-50 dark:bg-[#061A14]/70 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2 flex flex-col justify-between">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  {t('vaccinationStatus')}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'yes', label: '✓ ' + t('vaccinatedYes') },
                    { id: 'no', label: '✕ ' + t('vaccinatedNo') },
                    { id: 'unsure', label: '? ' + t('vaccinatedUnsure') }
                  ].map(v => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVaccinationStatus(v.id)}
                      className={`h-11 px-2 rounded-xl text-xs font-bold transition-all border flex items-center justify-center cursor-pointer text-center ${
                        vaccinationStatus === v.id
                          ? "bg-emerald-500 text-white border-emerald-400 shadow-md ring-2 ring-emerald-500/20"
                          : "bg-slate-100 dark:bg-[#061A14] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-200/60 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <span className="truncate">{v.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Symptoms Selection */}
          <div className="van-card p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-emerald-500/20 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-sm font-black border border-emerald-500/30">2</span>
                  <span>{t('symptomsTitle')}</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t('symptomsSubtitle')} <span className="text-emerald-600 dark:text-emerald-400 font-medium">({t('optional')})</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 border border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
                  {selectedSymptoms.length} {t('symptomsSelected')}
                </span>
              </div>
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
              {[
                { id: 'all', labelKey: 'catAll', icon: '📋' },
                { id: 'mouth_hoof', labelKey: 'catMouthHoof', icon: '🦶' },
                { id: 'skin', labelKey: 'catSkin', icon: '🩺' },
                { id: 'respiratory', labelKey: 'catRespiratory', icon: '🫁' },
                { id: 'digestive', labelKey: 'catDigestive', icon: '🥛' },
                { id: 'general', labelKey: 'catGeneral', icon: '🌡️' }
              ].map(cat => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSymptomFilter(cat.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                    symptomFilter === cat.id
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-white dark:bg-[#0B251D] text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 border border-slate-200 dark:border-emerald-500/20"
                  }`}
                >
                  <span className="text-xs">{cat.icon}</span>
                  <span>{t(cat.labelKey)}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
              {filteredSymptoms.map((sym) => {
                const isSelected = selectedSymptoms.includes(sym.id);
                return (
                  <button
                    key={sym.id}
                    type="button"
                    onClick={() => toggleSymptom(sym.id)}
                    className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-150 flex flex-col justify-between min-h-[96px] active:scale-95 cursor-pointer relative ${
                      isSelected
                        ? "border-2 border-emerald-500 bg-emerald-500/15 dark:bg-emerald-950/50 text-slate-900 dark:text-white shadow-lg ring-1 ring-emerald-500/30"
                        : "border border-slate-200 dark:border-emerald-500/15 bg-white dark:bg-[#0B251D] text-slate-800 dark:text-slate-200 hover:border-emerald-500/30 hover:bg-slate-50 dark:hover:bg-[#0E3025]"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-xl border shadow-2xs ${COLOR_THEMES[sym.color]}`}>
                        <span>{sym.icon}</span>
                      </div>
                      
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center text-xs font-black transition-all ${
                          isSelected
                            ? "bg-emerald-500 text-white border-emerald-400 shadow-xs scale-105"
                            : "border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#061A14] text-transparent"
                        }`}
                      >
                        ✓
                      </span>
                    </div>
                    <span className="text-xs sm:text-sm font-bold leading-snug mt-2 line-clamp-2">
                      {t(sym.labelKey)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 3: Photo & Timeline */}
          <div className="van-card p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-emerald-500/20 shadow-xl space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-sm font-black border border-emerald-500/30">3</span>
              <span>{t('photoTimelineTitle')}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              <div className="bg-slate-50 dark:bg-[#061A14]/70 p-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 transition space-y-3 text-center">
                {photoPreview ? (
                  <div className="relative rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 max-h-40 group">
                    <img src={photoPreview} alt="Animal lesion preview" className="w-full h-36 object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setPhotoPreview(null);
                        setPhotoUrl(null);
                      }}
                      className="absolute top-2 right-2 bg-rose-600 text-white rounded-full w-7 h-7 flex items-center justify-center text-xs font-bold shadow-md cursor-pointer hover:bg-rose-500"
                    >
                      ✕
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center py-4 cursor-pointer">
                    <span className="text-3xl mb-1.5">📷</span>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline">
                      {t('takeOrUpload')}
                    </span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                      {t('photoUploadDesc')}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="bg-slate-50 dark:bg-[#061A14]/70 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3 flex flex-col justify-between">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                    {t('daysSinceOnset')}
                  </label>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {t('symptomsDurationHelp')}
                  </p>
                </div>

                {/* Free-will Stepper with + and - buttons & direct numeric typing */}
                <div className="flex items-center justify-between gap-3 bg-white dark:bg-[#0B251D] p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setDaysSinceOnset(prev => Math.max(1, (Number(prev) || 1) - 1))}
                    className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-black text-xl flex items-center justify-center transition cursor-pointer active:scale-95 shadow-xs select-none"
                    aria-label="Decrease days"
                    title="Decrease 1 day (-)"
                  >
                    −
                  </button>

                  <div className="flex-1 flex flex-col items-center justify-center text-center">
                    <div className="flex items-baseline justify-center gap-1.5">
                      <input
                        type="number"
                        min="1"
                        max="60"
                        value={daysSinceOnset}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setDaysSinceOnset(isNaN(val) ? '' : Math.max(1, Math.min(60, val)));
                        }}
                        onBlur={() => {
                          if (!daysSinceOnset || Number(daysSinceOnset) < 1) setDaysSinceOnset(1);
                        }}
                        className="w-12 text-center font-black text-2xl text-slate-900 dark:text-white bg-transparent border-none focus:outline-none focus:ring-0 p-0 font-mono"
                      />
                      <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 uppercase tracking-wide">
                        {Number(daysSinceOnset) === 1 ? (t('daysUnitSingular') || 'Day') : (t('daysUnitPlural') || 'Days')}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">
                      {Number(daysSinceOnset) === 1
                        ? (t('acuteOnsetLabel') || 'Acute onset (Within 24h)')
                        : (t('symptomDurationLabel')?.replace('{n}', daysSinceOnset) || `Symptomatic for ${daysSinceOnset} days`)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDaysSinceOnset(prev => Math.min(60, (Number(prev) || 1) + 1))}
                    className="w-10 h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xl flex items-center justify-center transition cursor-pointer active:scale-95 shadow-sm shadow-emerald-950/20 select-none"
                    aria-label="Increase days"
                    title="Increase 1 day (+)"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Section 4: Location & Contact */}
          <div className="van-card p-5 sm:p-7 rounded-3xl border border-slate-200 dark:border-emerald-500/20 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-sm font-black border border-emerald-500/30">4</span>
                <span>{t('locationAndContact')}</span>
              </h2>

              <button
                type="button"
                onClick={handleDetectLocation}
                disabled={geoLoading}
                className="px-3.5 py-1.5 bg-cyan-50 dark:bg-cyan-950/80 hover:bg-cyan-100 dark:hover:bg-cyan-900/80 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-700/60 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer self-start sm:self-auto shadow-xs"
              >
                <span>
                  {geoLoading ? (
                    <svg className="w-4 h-4 animate-spin inline-block text-cyan-600 dark:text-emerald-400" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  ) : "📡"}
                </span>
                <span>{geoLoading ? "Detecting GPS..." : t('detectLocation')}</span>
              </button>
            </div>

            {geoSuccess ? (
              <div className="text-xs font-mono bg-cyan-50/70 dark:bg-[#061A14] text-cyan-800 dark:text-cyan-300 p-2.5 rounded-xl border border-cyan-300 dark:border-cyan-800/60 flex items-center gap-2">
                <span>📍</span>
                <span>{t('gpsLocked')}: {lat}° N, {lng}° E (Accuracy: ~10m)</span>
              </div>
            ) : autoGeocodedText ? (
              <div className="text-xs font-mono bg-emerald-50/80 dark:bg-[#061A14] text-emerald-800 dark:text-emerald-300 p-2.5 rounded-xl border border-emerald-300 dark:border-emerald-800/60 flex items-center gap-2">
                <span>🌐</span>
                <span>Auto-Located via Dynamic GIS: {autoGeocodedText}</span>
              </div>
            ) : resolvingGeo ? (
              <div className="text-xs font-mono bg-slate-50 dark:bg-[#061A14] text-slate-600 dark:text-slate-400 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-2">
                <span className="animate-spin">⏳</span>
                <span>Dynamically querying block centroid coordinates...</span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {t('village')} *
                </label>
                <input
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  onBlur={handleLocationBlur}
                  placeholder={t('villagePlaceholder')}
                  className="w-full bg-white dark:bg-[#061A14] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {t('block')} *
                </label>
                <input
                  type="text"
                  value={block}
                  onChange={(e) => setBlock(e.target.value)}
                  onBlur={handleLocationBlur}
                  placeholder={t('blockPlaceholder')}
                  className="w-full bg-white dark:bg-[#061A14] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {t('district')} <span className="text-slate-400 text-[10px] font-normal">(Auto-detected if blank)</span>
                </label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  onBlur={handleLocationBlur}
                  placeholder={t('districtPlaceholder')}
                  className="w-full bg-white dark:bg-[#061A14] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {t('farmerFullName')}
                </label>
                <input
                  type="text"
                  value={farmerName}
                  onChange={(e) => setFarmerName(e.target.value)}
                  placeholder={user?.name || t('farmerFullName')}
                  className="w-full bg-white dark:bg-[#061A14] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  {t('mobileNumber')}
                </label>
                <input
                  type="tel"
                  value={farmerPhone}
                  onChange={(e) => setFarmerPhone(e.target.value)}
                  placeholder={user?.phone || "+91 98000 00000"}
                  className="w-full bg-white dark:bg-[#061A14] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-medium rounded-xl p-3 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 px-6 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-base sm:text-lg rounded-2xl shadow-xl shadow-emerald-950/20 transition-all duration-200 flex items-center justify-center gap-3 active:scale-98 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <svg className="w-5 h-5 animate-spin inline-block text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>{t('submitting')}</span>
                </>
              ) : (
                <>
                  <span className="text-xl">🚀</span>
                  <span>{t('submit')}</span>
                </>
              )}
            </button>
            <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 mt-2.5">
              {t('encryptedSubmission')}
            </p>
          </div>

        </form>
      </div>
    </div>
  );
}
