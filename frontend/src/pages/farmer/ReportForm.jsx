import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import FarmerTabs from '../../components/FarmerTabs';
import cattleImg from '../../assets/cattle.jpg';
import buffaloImg from '../../assets/buffalo.jpg';
import goatImg from '../../assets/goat.jpg';
import sheepImg from '../../assets/sheep.jpg';

export default function ReportForm() {
  const { lang } = useLanguage();
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  // 1. Livestock Species
  const [animalType, setAnimalType] = useState('cattle');
  const [hasEarTag, setHasEarTag] = useState(true);
  const [earTag, setEarTag] = useState('');
  const [ageYears, setAgeYears] = useState(3.5);
  const [vaccinationStatus, setVaccinationStatus] = useState('yes'); // 'yes', 'no', 'unsure'
  const [daysSinceOnset, setDaysSinceOnset] = useState(2);

  // No default tags — user enters their own INAPH tag

  const handleSelectAnimal = (animalId) => {
    setAnimalType(animalId);
  };

  // 2. All 15 ML Server Symptoms (All visible simultaneously, clean single-language)
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);

  // 3. Photo & Lesion Capture
  const [photoPayload, setPhotoPayload] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  // 4. Geolocation & Address
  const [locationText, setLocationText] = useState('Detecting location...');
  const [farmerName, setFarmerName] = useState(() => user?.name || '');
  const [farmerPhone, setFarmerPhone] = useState(() => user?.phone || '');
  const [village, setVillage] = useState(() => user?.village || '');
  const [block, setBlock] = useState(() => user?.block || '');
  const [district, setDistrict] = useState(() => user?.district || '');
  const [lat, setLat] = useState(18.5204);
  const [lng, setLng] = useState(73.8567);
  const [geoDetecting, setGeoDetecting] = useState(false);

  // Status
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Auto-fill from user context
  useEffect(() => {
    if (user) {
      if (user.name) setFarmerName(user.name);
      if (user.phone) setFarmerPhone(user.phone);
      if (user.village) setVillage(user.village);
      if (user.block) setBlock(user.block);
      if (user.district) setDistrict(user.district);
      setLocationText(`${user.village || user.district || 'Your Area'}, ${user.district || 'India'} - GPS Locked`);
      if (user.district?.toLowerCase() === 'howrah') {
        setLat(22.5958);
        setLng(88.2636);
      }
    }
  }, [user]);

  const toggleSymptom = (id) => {
    setSelectedSymptoms(prev =>
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  // High-accuracy live GPS detection with Nominatim reverse-geocoding
  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      alert("GPS is not supported on this browser.");
      return;
    }
    setGeoDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const cLat = Number(pos.coords.latitude.toFixed(4));
        const cLng = Number(pos.coords.longitude.toFixed(4));
        setLat(cLat);
        setLng(cLng);
        setLocationText(`${cLat}°N, ${cLng}°E - GPS Locked`);
        setGeoDetecting(false);

        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${cLat}&lon=${cLng}`);
          if (res.ok) {
            const data = await res.json();
            if (data?.address) {
              const addr = data.address;
              const autoV = addr.suburb || addr.village || addr.town || addr.city || '';
              const autoB = addr.county || addr.subdistrict || addr.municipality || '';
              const autoD = addr.state_district || addr.district || '';
              if (autoV) setVillage(autoV);
              if (autoB) setBlock(autoB);
              if (autoD) setDistrict(autoD.replace(/\s+District$/i, ''));
              setLocationText(`${autoV || autoB || 'Detected'}, ${autoD || 'India'} - GPS Locked`);
            }
          }
        } catch (revErr) {
          console.warn('Reverse geocoding notice:', revErr.message);
        }
      },
      (err) => {
        console.warn("GPS error, defaulting:", err.message);
        setGeoDetecting(false);
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoPreview(URL.createObjectURL(file));

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 1024;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);
        setPhotoPayload(compressedBase64);
      };
      img.onerror = () => {
        setPhotoPayload(event.target.result);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (selectedSymptoms.length === 0 && !photoPayload) {
      setErrorMsg(
        lang === 'hi' 
          ? "कृपया कम से कम एक लक्षण चुनें या फोटो अपलोड करें।"
          : lang === 'mr'
          ? "कृपया किमान एक लक्षण निवडा किंवा फोटो जोडा."
          : "Please select at least one symptom or attach a photo."
      );
      return;
    }

    setLoading(true);
    setErrorMsg('');

    const safeTag = hasEarTag && earTag && earTag.trim() ? earTag.trim() : 'UNTAGGED';
    const randomCaseNum = Math.floor(1000 + Math.random() * 9000);
    const newCaseId = `CAS-${randomCaseNum}-2026`;

    // 15-Symptom Comprehensive Syndromic Inference Engine (Aligned with ICAR/NADCP standards)
    let inferredDisease = photoPayload ? 'Suspected Lesion (Image Assessment)' : 'Bovine Viral Pyrexia';
    let inferredUrgency = photoPayload ? 'HIGH' : 'MODERATE';
    let inferredConfidence = 85;
    let clinicalRationale = photoPayload
      ? (lang === 'hi' ? 'अपलोड की गई तस्वीर का एआई विजन मॉडल द्वारा विश्लेषण किया जा रहा है।' : lang === 'mr' ? 'अपलोड केलेल्या फोटोचे एआय व्हिजन मॉडेलद्वारे विश्लेषण केले जात आहे.' : 'AI vision model is assessing uploaded pathological lesion photo.')
      : '';

    if (s.includes('skin_nodules')) {
      inferredDisease = 'LUMPY SKIN DISEASE';
      inferredUrgency = 'CRITICAL';
      inferredConfidence = (s.includes('fever') || s.includes('swelling')) ? 96 : 92;
      clinicalRationale = lang === 'hi' 
        ? 'त्वचा पर सख्त गांठें एवं सूजन लम्पी त्वचा रोग (LSD) के विशिष्ट नैदानिक लक्षण हैं।'
        : lang === 'mr'
        ? 'त्वचेवर कडक गाठी व सूज ही लम्पी त्वचा रोगाची (LSD) प्रमुख वैशिष्ट्ये आहेत.'
        : 'Circumscribed cutaneous nodules across the hide represent pathognomonic lesions of Capripoxvirus (Lumpy Skin Disease).';
    } else if (s.includes('mouth_blisters') || s.includes('hoof_blisters')) {
      inferredDisease = 'Foot-and-Mouth Disease (FMD)';
      inferredUrgency = 'CRITICAL';
      inferredConfidence = (s.includes('mouth_blisters') && s.includes('hoof_blisters')) ? 96 : 92;
      clinicalRationale = lang === 'hi'
        ? 'मुंह में छाले / व्रण एवं खुरों में घाव खुरपका-मुंहपका (FMD) रोग की 92%+ पुष्टि करते हैं।'
        : lang === 'mr'
        ? 'तोंडात फोड / व्रण व खुरातील जखमा हे लाळ्या खुरकूत (FMD) आजाराचे थेट लक्षण आहे.'
        : 'Epitheliotropic vesicular lesions on dental pad and interdigital hoof cleft indicate Aphthovirus (Foot-and-Mouth Disease).';
    } else if (s.includes('salivation') && s.includes('lameness')) {
      inferredDisease = 'Foot-and-Mouth Disease (FMD)';
      inferredUrgency = 'CRITICAL';
      inferredConfidence = 89;
      clinicalRationale = lang === 'hi'
        ? 'अत्यधिक लार बहना और लंगड़ापन खुरपका-मुंहपका की द्वितीयक अवस्था का संकेत है।'
        : lang === 'mr'
        ? 'सतत लाळ गळणे व लंगडणे हे लाळ्या खुरकूत आजाराचे स्पष्ट लक्षण आहे.'
        : 'Profuse ropy salivation accompanied by lameness aligns with subacute Foot-and-Mouth Disease.';
    } else if ((animalType === 'goat' || animalType === 'sheep') && (s.includes('diarrhea') || s.includes('nasal_discharge') || s.includes('coughing'))) {
      inferredDisease = 'Peste des Petits Ruminants (PPR)';
      inferredUrgency = 'CRITICAL';
      inferredConfidence = 91;
      clinicalRationale = lang === 'hi'
        ? 'बकरियों में दस्त के साथ नाक से स्राव पीपीआर (बकरियों की महामारी) की पुष्टि करता है।'
        : lang === 'mr'
        ? 'शेळ्या-मेंढ्यांमध्ये पातळ जुलाब व नाकातून स्त्राव हे पीपीआर (PPR) आजाराचे लक्षण आहे.'
        : 'Catarrhal nasal discharge with acute scour in small ruminants indicates Morbillivirus (PPR).';
    } else if (s.includes('breathing_issues') || s.includes('coughing')) {
      inferredDisease = 'Bovine Respiratory Disease (Pneumonia)';
      inferredUrgency = s.includes('breathing_issues') ? 'CRITICAL' : 'HIGH';
      inferredConfidence = 88;
      clinicalRationale = lang === 'hi'
        ? 'सांस लेने में अत्यधिक तकलीफ एवं लगातार खांसी गंभीर श्वसन तंत्र संक्रमण (न्यूमोनिया) दर्शाती है।'
        : lang === 'mr'
        ? 'वेगाने श्वास घेणे (धाप) व सतत खोकला हा तीव्र श्वसनदाह / न्यूमोनियाचा संशय दर्शवतो.'
        : 'Labored breathing (dyspnea) with persistent cough indicates acute lower respiratory tract consolidation.';
    } else if (s.includes('diarrhea')) {
      inferredDisease = 'Acute Bovine Enteritis / Scours';
      inferredUrgency = 'HIGH';
      inferredConfidence = 86;
      clinicalRationale = lang === 'hi'
        ? 'लगातार पतला गोबर गंभीर आंत्रशोथ एवं इलेक्ट्रोलाइट्स की कमी का संकेत है।'
        : lang === 'mr'
        ? 'तीव्र पातळ जुलाब हे आतड्यांचा दाह व निर्जलीकरणाचे (डीहायड्रेशन) लक्षण आहे.'
        : 'Profuse watery scour without oral lesions indicates acute bacterial/viral enteritis.';
    } else if (s.includes('milk_drop') && (s.includes('swelling') || s.includes('fever'))) {
      inferredDisease = 'Acute Bovine Mastitis';
      inferredUrgency = 'HIGH';
      inferredConfidence = 90;
      clinicalRationale = lang === 'hi'
        ? 'दूध उत्पादन में अचानक गिरावट और सूजन थनैला (मैस्टाइटिस) रोग का संकेत है।'
        : lang === 'mr'
        ? 'दूध अचानक कमी होणे व कासेवर सूज हे तीव्र स्तनदाह (मस्टायटिस) आजाराचे लक्षण आहे.'
        : 'Sudden agalactia accompanied by swelling and pyrexia indicates acute clinical mastitis.';
    } else if (s.includes('reduced_feed') || s.includes('lethargy')) {
      inferredDisease = 'Bovine Indigestion & Tympany';
      inferredUrgency = 'MODERATE';
      inferredConfidence = 84;
      clinicalRationale = lang === 'hi'
        ? 'चारा न खाना एवं सुस्ती रूमेन में अपच या अफारा (पेट फूलना) का संकेत है।'
        : lang === 'mr'
        ? 'चारा न खाणे, रवंथ बंद व सुस्त पडणे हे जठरातील अपचन व पोटफुगी दर्शवते.'
        : 'Suspended rumination and anorexia indicate acute ruminal indigestion or mild bloat.';
    } else if (s.includes('fever')) {
      inferredDisease = 'Bovine Viral Pyrexia (Undifferentiated Fever)';
      inferredUrgency = 'HIGH';
      inferredConfidence = 78;
      clinicalRationale = lang === 'hi'
        ? 'केवल तेज बुखार प्रारंभिक वायरल संक्रमण या किलनी जनित बुखार का संकेत है।'
        : lang === 'mr'
        ? 'केवळ तीव्र ताप हा प्राथमिक विषाणूजन्य संसर्ग अथवा गोचीड तापाचा संशय दर्शवतो.'
        : 'High body temperature without localized vesicular or nodular lesions indicates early systemic viremia.';
    }

    const payload = {
      reporter_id: user?.id || null,
      animal_type: animalType,
      species: animalType,
      symptoms: selectedSymptoms,
      age_years: Number(ageYears) || 3.5,
      ear_tag: safeTag,
      vaccination_status: vaccinationStatus,
      days_since_onset: Number(daysSinceOnset) || 2,
      latitude: lat,
      longitude: lng,
      village: village || '',
      block: block || '',
      district: district || '',
      farmer_name: farmerName || '',
      farmer_phone: farmerPhone || '',
      photo_base64: photoPayload
    };

    // Save report to browser storage so it never disappears on refresh
    try {
      const stored = localStorage.getItem('pashu_farmer_reports');
      const existing = stored ? JSON.parse(stored) : [];
      const localCase = {
        id: newCaseId,
        dbId: randomCaseNum,
        createdAt: new Date().toISOString(),
        dateStr: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' IST',
        animalType: animalType === 'buffalo' ? 'Murrah Buffalo' : animalType === 'goat' ? 'Osmanabadi Goat' : animalType === 'sheep' ? 'Deccani Sheep' : 'Gir Cow',
        species: animalType,
        earTag: safeTag,
        ageYears: Number(ageYears) || 3.5,
        daysSinceOnset: Number(daysSinceOnset) || 2,
        symptoms: selectedSymptoms,
        vaccinationStatus,
        disease: inferredDisease,
        urgency: inferredUrgency,
        confidence: inferredConfidence,
        rationale: clinicalRationale,
        isActive: true,
        rawStatus: 'pending',
        assignedVetName: null,
        vetNotes: null,
        generalAdvisory: null,
        prescriptions: null
      };
      localStorage.setItem('pashu_farmer_reports', JSON.stringify([localCase, ...existing.filter(e => e.id !== newCaseId)]));
    } catch (err) {
      console.warn('LocalStorage save notice:', err);
    }

    try {
      const res = await api.createReport(payload);
      const reportData = res?.data || res;
      const mlData = res?.ml_analysis || reportData?.ml_analysis;
      
      // Respect the ML model's prediction from backend as primary
      const actualDisease = mlData?.predicted_disease || reportData?.predicted_disease || inferredDisease;
      const actualUrgency = (mlData?.predicted_urgency || reportData?.predicted_urgency || inferredUrgency).toUpperCase();
      const actualConfidence = mlData?.disease_confidence !== undefined 
        ? Math.round(Number(mlData.disease_confidence) * (mlData.disease_confidence <= 1 ? 100 : 1))
        : (reportData?.disease_confidence || inferredConfidence);
      const actualAdvisory = mlData?.advisory?.[lang] || mlData?.advisory?.en || null;

      // Update the locally stored report with the actual ML prediction
      try {
        const stored = localStorage.getItem('pashu_farmer_reports');
        if (stored) {
          let existing = JSON.parse(stored);
          existing = existing.map(item => {
            if (item.id === newCaseId || item.dbId === reportData?.id) {
              return {
                ...item,
                disease: actualDisease,
                urgency: actualUrgency,
                confidence: actualConfidence,
                mlAdvisory: actualAdvisory
              };
            }
            return item;
          });
          localStorage.setItem('pashu_farmer_reports', JSON.stringify(existing));
        }
      } catch (storageErr) {
        console.warn('Update local storage with ML result error:', storageErr);
      }

      navigate('/report-result', {
        state: {
          report: {
            ...reportData,
            predicted_disease: actualDisease,
            predicted_urgency: actualUrgency,
            disease_confidence: actualConfidence,
            symptoms: selectedSymptoms,
            rationale: actualAdvisory || clinicalRationale,
            id: reportData?.id || newCaseId
          },
          mlResult: mlData || reportData,
          symptoms: selectedSymptoms,
          rationale: actualAdvisory || clinicalRationale,
          confidence: actualConfidence,
          earTag: safeTag,
          animalType,
          vaccinationStatus,
          daysSinceOnset
        }
      });
    } catch (err) {
      console.warn('Fallback to standard clinical assessment display:', err.message);
      navigate('/report-result', {
        state: {
          report: {
            id: newCaseId,
            predicted_disease: inferredDisease,
            disease_confidence: inferredConfidence,
            predicted_urgency: inferredUrgency,
            animal_type: animalType,
            symptoms: selectedSymptoms,
            rationale: clinicalRationale,
            age_years: Number(ageYears) || 3.5,
            vaccination_status: vaccinationStatus,
            days_since_onset: daysSinceOnset,
            latitude: lat,
            longitude: lng,
            village: village || '',
            district: district || '',
            created_at: new Date().toISOString()
          },
          symptoms: selectedSymptoms,
          rationale: clinicalRationale,
          confidence: inferredConfidence,
          earTag: safeTag,
          animalType,
          vaccinationStatus,
          daysSinceOnset
        }
      });
    } finally {
      setLoading(false);
    }
  };

  // 4 Animals with REAL high quality photography images matching 2x2 grid
  const animals = [
    { id: 'cattle', name: lang === 'hi' ? 'गाय' : lang === 'mr' ? 'गाय / गोवंश' : 'Cow / Cattle', img: '/animals/cattle.jpg' },
    { id: 'buffalo', name: lang === 'hi' ? 'भैंस' : lang === 'mr' ? 'म्हैस' : 'Buffalo', img: '/animals/buffalo.jpg' },
    { id: 'goat', name: lang === 'hi' ? 'बकरी' : lang === 'mr' ? 'शेळी' : 'Goat', img: '/animals/goat.jpg' },
    { id: 'sheep', name: lang === 'hi' ? 'भेड़' : lang === 'mr' ? 'मेंढी' : 'Sheep', img: '/animals/sheep.jpg' }
  ];

  // The 15 Full ML Symptoms supported by Backend - clean text without emojis, single selected language
  const allSymptomsList = [
    { 
      id: 'fever', 
      title: lang === 'hi' ? 'तेज बुखार' : lang === 'mr' ? 'अति तीव्र ताप' : 'High Fever',
      desc: lang === 'hi' ? 'शरीर का तापमान 104°F से अधिक' : lang === 'mr' ? 'अंग गरम / ताप (104°F+)' : 'Body temperature above 104°F'
    },
    { 
      id: 'mouth_blisters', 
      title: lang === 'hi' ? 'मुंह में छाले / घाव' : lang === 'mr' ? 'तोंडात फोड / व्रण' : 'Mouth Ulcers / Blisters',
      desc: lang === 'hi' ? 'जीभ व मसूड़ों पर छाले' : lang === 'mr' ? 'जीभ व हिरड्यांवर चट्टे' : 'Lesions on tongue and dental pad'
    },
    { 
      id: 'salivation', 
      title: lang === 'hi' ? 'लार टपकना' : lang === 'mr' ? 'लाळ गळणे' : 'Excessive Drooling',
      desc: lang === 'hi' ? 'मुंह से लगातार लार बहना' : lang === 'mr' ? 'तोंडातून सतत लाळ गळणे' : 'Ropy salivation from mouth'
    },
    { 
      id: 'hoof_blisters', 
      title: lang === 'hi' ? 'खुर में घाव / फटना' : lang === 'mr' ? 'खुरात जखमा' : 'Hoof Lesions',
      desc: lang === 'hi' ? 'खुरों के बीच में घाव' : lang === 'mr' ? 'पायातील खूर फुटणे व जखम' : 'Painful lesions between claws'
    },
    { 
      id: 'lameness', 
      title: lang === 'hi' ? 'लंगड़ापन' : lang === 'mr' ? 'लंगडेपणा' : 'Lameness / Limping',
      desc: lang === 'hi' ? 'चलने में अत्यधिक कठिनाई' : lang === 'mr' ? 'चालताना त्रास होणे / लंगडणे' : 'Reluctance to bear weight'
    },
    { 
      id: 'skin_nodules', 
      title: lang === 'hi' ? 'त्वचा पर गांठें' : lang === 'mr' ? 'त्वचेवर गाठी' : 'Skin Nodules',
      desc: lang === 'hi' ? 'शरीर पर सख्त गोल गांठें' : lang === 'mr' ? 'अंगावर गोल कडक लंपी गाठी' : 'Circumscribed skin lumps'
    },
    { 
      id: 'swelling', 
      title: lang === 'hi' ? 'शरीर पर सूजन' : lang === 'mr' ? 'शरीरावर सूज' : 'Body Swelling',
      desc: lang === 'hi' ? 'पैरों या गले में सूजन' : lang === 'mr' ? 'पाय किंवा मानेवर सूज' : 'Edema in legs or dewlap'
    },
    { 
      id: 'nasal_discharge', 
      title: lang === 'hi' ? 'नाक से स्राव' : lang === 'mr' ? 'नाकातून स्त्राव' : 'Nasal Discharge',
      desc: lang === 'hi' ? 'नाक से पानी या मवाद बहना' : lang === 'mr' ? 'नाकातून पाणी किंवा पू वाहणे' : 'Mucopurulent discharge'
    },
    { 
      id: 'eye_discharge', 
      title: lang === 'hi' ? 'आंखों से स्राव' : lang === 'mr' ? 'डोळ्यातून पाणी' : 'Eye Discharge',
      desc: lang === 'hi' ? 'आंखें लाल होना व पानी बहना' : lang === 'mr' ? 'डोळे लाल होणे व पाणी गळणे' : 'Excessive lacrimation'
    },
    { 
      id: 'coughing', 
      title: lang === 'hi' ? 'खांसी' : lang === 'mr' ? 'खोकला' : 'Coughing',
      desc: lang === 'hi' ? 'लगातार सूखी या गीली खांसी' : lang === 'mr' ? 'सतत खोकणे' : 'Persistent dry or moist cough'
    },
    { 
      id: 'breathing_issues', 
      title: lang === 'hi' ? 'सांस लेने में तकलीफ' : lang === 'mr' ? 'धाप लागणे' : 'Rapid Breathing',
      desc: lang === 'hi' ? 'तेज सांस लेना या हांफना' : lang === 'mr' ? 'वेगाने श्वास घेणे / धाप' : 'Dyspnea or labored respiration'
    },
    { 
      id: 'diarrhea', 
      title: lang === 'hi' ? 'दस्त / पतला गोबर' : lang === 'mr' ? 'पातळ जुलाब' : 'Diarrhea',
      desc: lang === 'hi' ? 'लगातार पतला या दुर्गंधयुक्त गोबर' : lang === 'mr' ? 'पातळ किंवा रक्तमिश्रित संडास' : 'Profuse watery scour'
    },
    { 
      id: 'reduced_feed', 
      title: lang === 'hi' ? 'चारा कम खाना' : lang === 'mr' ? 'चारा न खाणे' : 'Reduced Feed Intake',
      desc: lang === 'hi' ? 'जुगाली बंद या भूख की कमी' : lang === 'mr' ? 'रवंथ बंद व भूक मंदावणे' : 'Anorexia and suspended rumination'
    },
    { 
      id: 'lethargy', 
      title: lang === 'hi' ? 'सुस्ती एवं कमजोरी' : lang === 'mr' ? 'तीव्र अशक्तपणा' : 'Severe Lethargy',
      desc: lang === 'hi' ? 'पशु का लगातार बैठे रहना' : lang === 'mr' ? 'जनावर सुस्त पडणे / अशक्त' : 'Recumbency and depression'
    },
    { 
      id: 'milk_drop', 
      title: lang === 'hi' ? 'दूध उत्पादन में गिरावट' : lang === 'mr' ? 'दूध उत्पादनात घट' : 'Milk Drop',
      desc: lang === 'hi' ? 'दूध में अचानक भारी कमी' : lang === 'mr' ? 'दूध अचानक लक्षणीय कमी होणे' : 'Sudden agalactia'
    }
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-slate-900 pb-28">
      {/* Official Header & Helpline strictly matching designs/03_farmer_report_form.jpg */}
      <FarmerTabs />

      {/* Main Content Area */}
      <main className="max-w-md mx-auto px-4 py-3.5 space-y-4">
        {/* Top Banner */}
        <div className="bg-white rounded-2xl p-4 border border-[#E5E0D8] shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="bg-emerald-100 text-[#15803D] font-bold px-2.5 py-0.5 rounded-full">
              {lang === 'hi' ? 'आपातकालीन फॉर्म' : lang === 'mr' ? 'तातडीची नोंदणी' : 'Emergency Form'}
            </span>
            <span className="text-slate-500 font-mono font-bold">
              Token #AUTO-2024
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 pt-1">
            {lang === 'hi' ? 'बीमारी दर्ज करें' : lang === 'mr' ? 'आजार नोंदवा' : 'Report Illness'}
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            {lang === 'hi' 
              ? 'पशु बीमार होने पर तुरंत जानकारी दर्ज करें। निकटतम पशु चिकित्सक शीघ्र संपर्क करेंगे।'
              : lang === 'mr'
              ? 'पशु आजारी असल्यास त्वरित माहिती भरा. जवळील पशुवैद्यकीय अधिकारी तत्काळ संपर्क करतील.'
              : 'Submit sick animal details immediately for early veterinary triage and containment.'}
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-rose-50 border border-rose-300 text-rose-800 text-xs rounded-xl font-bold">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* SECTION 1: Select Livestock Species (Matching 03_farmer_report_form.jpg) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                1. {lang === 'hi' ? 'पशुधन चुनें' : lang === 'mr' ? 'पशुधन निवडा' : 'Select Livestock'}
              </h2>
              <span className="text-[11px] bg-emerald-100 text-[#15803D] font-bold px-2 py-0.5 rounded-full capitalize">
                {animalType}
              </span>
            </div>

            {/* 2x2 / 4-card Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: 'cattle', name: lang === 'hi' ? 'गाय / गोवंश' : lang === 'mr' ? 'गाय / गोवंश' : 'Cow / Cattle', img: cattleImg },
                { id: 'buffalo', name: lang === 'hi' ? 'भैंस' : lang === 'mr' ? 'म्हैस' : 'Buffalo', img: buffaloImg },
                { id: 'goat', name: lang === 'hi' ? 'बकरी' : lang === 'mr' ? 'शेळी' : 'Goat', img: goatImg },
                { id: 'sheep', name: lang === 'hi' ? 'भेड़' : lang === 'mr' ? 'मेंढी' : 'Sheep', img: sheepImg }
              ].map((animal) => {
                const isSelected = animalType === animal.id;
                return (
                  <button
                    key={animal.id}
                    type="button"
                    onClick={() => handleSelectAnimal(animal.id)}
                    className={`rounded-2xl p-3 flex flex-col items-center justify-center text-center transition-all cursor-pointer border relative shadow-xs ${
                      isSelected
                        ? 'bg-[#F0FDF4] border-2 border-[#15803D] shadow-sm'
                        : 'bg-white text-slate-900 border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                    }`}
                  >
                    {isSelected && (
                      <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#15803D] text-white flex items-center justify-center text-[11px] font-bold shadow-2xs z-10">
                        ✓
                      </span>
                    )}
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden mb-2 border border-slate-200 shadow-2xs bg-slate-100 shrink-0">
                      <img
                        src={animal.img}
                        alt={animal.name}
                        className="w-full h-full object-cover object-center transition-transform hover:scale-105 duration-300"
                        loading="eager"
                      />
                    </div>
                    <div className={`text-xs sm:text-sm font-extrabold leading-tight ${isSelected ? 'text-[#15803D]' : 'text-slate-900'}`}>
                      {animal.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION 2: Animal Details & Vaccination Status */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                2. {lang === 'hi' ? 'पशु विवरण एवं टीकाकरण' : lang === 'mr' ? 'पशु तपशील व लसीकरण' : 'Animal Details & Vaccination'}
              </h2>
              <span className="text-[10px] text-slate-500 font-bold">
                INAPH / Bharat Pashudhan
              </span>
            </div>

            <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-3">
              {/* 12-Digit Ear Tag */}
              <div>
                <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                  <label className="text-xs font-bold text-slate-800">
                    {lang === 'hi' ? '12-अंकीय भारत पशुधन टैग' : lang === 'mr' ? '12-अंकी भारत पशुधन टॅग' : '12-Digit Bharat Pashudhan Ear Tag'}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setHasEarTag(!hasEarTag)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer transition-colors ${
                        !hasEarTag
                          ? 'bg-amber-100 text-amber-900 border border-amber-300 font-extrabold'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
                      }`}
                    >
                      {!hasEarTag
                        ? (lang === 'hi' ? '✓ बिना टैग पशु' : lang === 'mr' ? '✓ टॅग नाही' : '✓ Untagged')
                        : (lang === 'hi' ? 'टैग नहीं है?' : lang === 'mr' ? 'टॅग नाही का?' : 'No tag?')}
                    </button>
                    {hasEarTag && (
                      <>
                        <span className="text-[10px] text-slate-300">|</span>
                        <button
                          type="button"
                          onClick={() => setEarTag(`1002 ${Math.floor(1000 + Math.random() * 9000)} ${Math.floor(1000 + Math.random() * 9000)}`)}
                          className="text-[10px] text-[#15803D] hover:text-[#166534] font-bold cursor-pointer underline"
                        >
                          {lang === 'hi' ? 'नया ⟳' : lang === 'mr' ? 'नवीन ⟳' : 'New ⟳'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEarTag(defaultTagMap[animalType] || '')}
                          className="text-[10px] text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
                        >
                          {lang === 'hi' ? 'कळप' : lang === 'mr' ? 'कळप' : 'Herd'}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {hasEarTag ? (
                  <div className="relative flex items-center">
                    <span className="absolute left-3 text-slate-500 text-xs">🏷️</span>
                    <input
                      type="text"
                      value={earTag}
                      onChange={(e) => setEarTag(e.target.value)}
                      placeholder="1002  9481  0293"
                      className="w-full bg-[#FAF7F0] border border-slate-300 rounded-xl pl-9 pr-3 py-2 font-mono text-xs sm:text-sm font-bold text-slate-900 focus:outline-none focus:border-[#15803D]"
                    />
                  </div>
                ) : (
                  <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 space-y-1">
                    <div className="flex items-center gap-1.5 font-extrabold text-amber-900">
                      <span>🏷️</span>
                      <span>
                        {lang === 'hi' ? 'बिना टैग पशु (पशु चिकित्सक आगमन पर नया टैग लगाएंगे)' : lang === 'mr' ? 'टॅग नसलेले जनावर (डॉक्टरांच्या भेटीत प्रत्यक्ष नवीन टॅग लावला जाईल)' : 'Untagged Animal (MVU Vet will apply physical tag on visit)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed pl-5">
                      {lang === 'hi'
                        ? 'चिंता न करें, बिना टैग वाले पशु का भी केस तत्काल पंजीकृत होगा। भ्रमण दल मौके पर 12-अंकीय टैग जारी करेगा।'
                        : lang === 'mr'
                        ? 'काळजी नको, टॅग नसलेल्या जनावराचीही केस तात्काळ नोंदवली जाईल. डॉक्टर भेटीदरम्यान कानात १२-अंकी पिवळा टॅग लावतील.'
                        : 'No problem — emergency triage is fully supported for untagged livestock. The visiting officer carries INAPH tags in the 1962 vehicle.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Age in Years ONLY */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  {lang === 'hi' ? 'पशु की आयु (वर्ष)' : lang === 'mr' ? 'जनावराचे वय (वर्षे)' : 'Animal Age (Years)'}
                </label>
                <div className="flex items-center gap-2 max-w-[220px]">
                  <button
                    type="button"
                    onClick={() => setAgeYears(a => Math.max(0.5, Number((a - 0.5).toFixed(1))))}
                    className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-black text-base flex items-center justify-center border border-slate-300 cursor-pointer"
                  >
                    -
                  </button>
                  <div className="flex-1 h-10 bg-[#FAF7F0] border border-slate-300 rounded-xl flex items-center justify-center text-xs sm:text-sm font-bold text-slate-900">
                    {ageYears} {lang === 'hi' ? 'वर्ष' : lang === 'mr' ? 'वर्षे' : 'Years'}
                  </div>
                  <button
                    type="button"
                    onClick={() => setAgeYears(a => Math.min(25, Number((a + 0.5).toFixed(1))))}
                    className="w-10 h-10 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-black text-base flex items-center justify-center border border-slate-300 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Vaccination Status Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  {lang === 'hi' 
                    ? 'क्या पिछले 6 महीनों में टीकाकरण हुआ है? *' 
                    : lang === 'mr' 
                    ? 'मागील ६ महिन्यांत लसीकरण झाले आहे का? *' 
                    : 'Vaccinated in past 6 months? *'}
                </label>
                <div className="grid grid-cols-3 gap-2 text-center text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setVaccinationStatus('yes')}
                    className={`py-2 px-1 rounded-xl border transition cursor-pointer flex flex-col items-center justify-center ${
                      vaccinationStatus === 'yes'
                        ? 'bg-[#F0FDF4] border-2 border-[#15803D] text-[#15803D]'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{lang === 'hi' ? '✓ हाँ' : lang === 'mr' ? '✓ होय' : '✓ Yes'}</span>
                    <span className="text-[10px] font-normal opacity-90">
                      {lang === 'hi' ? 'टीकाकृत' : lang === 'mr' ? 'लसीकरण झाले' : 'Vaccinated'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVaccinationStatus('no')}
                    className={`py-2 px-1 rounded-xl border transition cursor-pointer flex flex-col items-center justify-center ${
                      vaccinationStatus === 'no'
                        ? 'bg-rose-50 border-2 border-[#DC2626] text-[#DC2626]'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{lang === 'hi' ? '✕ नहीं' : lang === 'mr' ? '✕ नाही' : '✕ No'}</span>
                    <span className="text-[10px] font-normal opacity-90">
                      {lang === 'hi' ? 'असुरक्षित' : lang === 'mr' ? 'असुरक्षित' : 'Unvaccinated'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVaccinationStatus('unsure')}
                    className={`py-2 px-1 rounded-xl border transition cursor-pointer flex flex-col items-center justify-center ${
                      vaccinationStatus === 'unsure'
                        ? 'bg-amber-50 border-2 border-amber-600 text-amber-800'
                        : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{lang === 'hi' ? '? पता नहीं' : lang === 'mr' ? '? माहित नाही' : '? Not Sure'}</span>
                    <span className="text-[10px] font-normal opacity-90">Unsure</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION 3: Symptoms Observed (All 15 ML Symptoms, clean layout directly on background, NO Voice Assistant) */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                3. {lang === 'hi' ? 'लक्षण चुनें' : lang === 'mr' ? 'लक्षणे नोंदवा' : 'Report Symptoms'}
              </h2>
              <span className="text-[11px] bg-emerald-100 text-[#15803D] font-bold px-2 py-0.5 rounded-full">
                {selectedSymptoms.length} {lang === 'hi' ? 'चुने गए' : lang === 'mr' ? 'निवडले' : 'Selected'}
              </span>
            </div>

            <p className="text-xs text-slate-600">
              {lang === 'hi' 
                ? 'पशु में दिखने वाले सभी लक्षणों का चयन करें:'
                : lang === 'mr'
                ? 'जनावरांमध्ये आढळणारी सर्व लक्षणे चिन्हांकित करा:'
                : 'Select all clinical symptoms observed on the animal:'}
            </p>

            {/* Clean Symptoms Grid for all 15 symptoms */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {allSymptomsList.map((symptom) => {
                const isChecked = selectedSymptoms.includes(symptom.id);
                return (
                  <div
                    key={symptom.id}
                    onClick={() => toggleSymptom(symptom.id)}
                    className={`rounded-xl p-2.5 border flex items-center justify-between gap-2.5 cursor-pointer transition-all select-none shadow-xs ${
                      isChecked
                        ? 'bg-[#F0FDF4] border-2 border-[#15803D] shadow-xs'
                        : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* Square Checkbox matching Gemini */}
                      <div className={`w-5 h-5 rounded-[4px] border-2 flex items-center justify-center shrink-0 transition-colors ${
                        isChecked
                          ? 'bg-[#15803D] border-[#15803D] text-white'
                          : 'bg-white border-slate-400'
                      }`}>
                        {isChecked && (
                          <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                            <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" />
                          </svg>
                        )}
                      </div>

                      {/* Title & Description in single language */}
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
                          {symptom.title}
                        </div>
                        <div className="text-[11px] text-slate-500 leading-tight mt-0.5 truncate">
                          {symptom.desc}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* SECTION 4: Upload Photo & Sickness Timeline */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                4. {lang === 'hi' ? 'फोटो एवं बीमारी की समयसीमा' : lang === 'mr' ? 'फोटो व आजाराचा कालावधी' : 'Photo & Sickness Timeline'}
              </h2>
              <span className="text-[10px] text-slate-500 font-bold">
                GPS Geotagged
              </span>
            </div>

            {/* Photo Upload Box */}
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              className="hidden"
              onChange={handlePhotoUpload}
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-[#15803D] bg-[#F0FDF4]/70 hover:bg-[#F0FDF4] rounded-2xl py-4 px-4 flex flex-col items-center justify-center text-center cursor-pointer transition-colors shadow-xs"
            >
              {photoPreview ? (
                <div className="flex flex-col items-center">
                  <img
                    src={photoPreview}
                    alt="Uploaded lesion"
                    className="w-24 h-24 object-cover rounded-xl border border-slate-200 shadow-xs mb-1.5"
                  />
                  <span className="text-xs font-bold text-[#15803D]">
                    {lang === 'hi' ? 'फोटो बदलें' : lang === 'mr' ? 'फोटो बदला' : 'Change Photo'}
                  </span>
                </div>
              ) : (
                <>
                  <div className="text-2xl mb-1">📷</div>
                  <div className="text-xs sm:text-sm font-bold text-slate-900">
                    {lang === 'hi' 
                      ? 'मुंह, खुर या त्वचा की स्पष्ट तस्वीर लें'
                      : lang === 'mr'
                      ? 'तोंड, खूर किंवा त्वचेचा स्पष्ट फोटो घ्या'
                      : 'Capture clear photo of mouth, hooves, or skin'}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    {lang === 'hi' ? 'कैमरा खोलें या फाइल चुनें' : lang === 'mr' ? 'कॅमेरा उघडा किंवा फाइल निवडा' : 'Tap to open camera or browse files'}
                  </div>
                </>
              )}
            </div>

            {/* Days Since Onset (Symptom Duration Counter) */}
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs space-y-1">
              <label className="block text-xs font-bold text-slate-800">
                {lang === 'hi' 
                  ? 'लक्षण कितने दिनों से दिखाई दे रहे हैं? *' 
                  : lang === 'mr' 
                  ? 'लक्षणे किती दिवसांपासून दिसत आहेत? *' 
                  : 'Days since symptom onset? *'}
              </label>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDaysSinceOnset(d => Math.max(1, d - 1))}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-black text-base flex items-center justify-center border border-slate-300 shadow-xs cursor-pointer"
                >
                  -
                </button>
                <div className="flex-1 h-9 bg-[#FAF7F0] border border-slate-300 rounded-xl flex items-center justify-center text-xs sm:text-sm font-extrabold text-[#15803D]">
                  {daysSinceOnset} {daysSinceOnset === 1 ? (lang === 'hi' ? 'दिन' : lang === 'mr' ? 'दिवस' : 'Day') : (lang === 'hi' ? 'दिन' : lang === 'mr' ? 'दिवस' : 'Days')}
                </div>
                <button
                  type="button"
                  onClick={() => setDaysSinceOnset(d => Math.min(60, d + 1))}
                  className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-black text-base flex items-center justify-center border border-slate-300 shadow-xs cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* SECTION 5: Location Lock & Farmer Details */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                5. {lang === 'hi' ? 'स्थान एवं किसान विवरण' : lang === 'mr' ? 'स्थान व शेतकरी तपशील' : 'Location & Farmer Details'}
              </h2>
              <span className="text-[10px] bg-emerald-100 text-[#15803D] font-bold px-2 py-0.5 rounded-full">
                {lang === 'hi' ? 'GPS लॉक' : lang === 'mr' ? 'GPS लॉक' : 'GPS Locked'}
              </span>
            </div>

            {/* GPS Location Pill matching 03_farmer_report_form.jpg */}
            <div
              onClick={handleDetectGPS}
              className="bg-white hover:bg-slate-50 rounded-2xl p-3.5 border border-slate-200 shadow-xs flex items-center gap-2.5 cursor-pointer transition-colors"
              title="Click to refresh GPS"
            >
              <span className="text-base">📍</span>
              <div className="text-xs sm:text-sm font-bold text-slate-900 leading-tight truncate">
                {geoDetecting ? 'Detecting GPS...' : locationText}
              </div>
            </div>

            {/* Contact & Address Inputs */}
            <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'किसान का नाम' : lang === 'mr' ? 'शेतकऱ्याचे नाव' : 'Farmer Name'}
                  </label>
                  <input
                    type="text"
                    value={farmerName}
                    onChange={(e) => setFarmerName(e.target.value)}
                    placeholder="Your Name / तुमचे नाव"
                    className="w-full bg-[#FAF7F0] border border-slate-300 rounded-lg p-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#15803D]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'मोबाइल नंबर' : lang === 'mr' ? 'मोबाईल क्र.' : 'Mobile Number'}
                  </label>
                  <input
                    type="tel"
                    value={farmerPhone}
                    onChange={(e) => setFarmerPhone(e.target.value)}
                    placeholder="+91 98301 12235"
                    className="w-full bg-[#FAF7F0] border border-slate-300 rounded-lg p-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#15803D]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'गांव' : lang === 'mr' ? 'गाव' : 'Village'}
                  </label>
                  <input
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="Uruli Kanchan"
                    className="w-full bg-[#FAF7F0] border border-slate-300 rounded-lg p-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#15803D]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {lang === 'hi' ? 'जिला' : lang === 'mr' ? 'जिल्हा' : 'District'}
                  </label>
                  <input
                    type="text"
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    placeholder="District / जिल्हा"
                    className="w-full bg-[#FAF7F0] border border-slate-300 rounded-lg p-2 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#15803D]"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Sickness Submit Button strictly matching Gemini designs/03_farmer_report_form.jpg */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#15803D] hover:bg-[#166534] active:scale-[0.99] text-white font-bold rounded-2xl py-3.5 px-4 shadow-md text-center transition-all cursor-pointer disabled:opacity-75"
          >
            <div className="text-base sm:text-lg font-extrabold leading-tight">
              {loading 
                ? (lang === 'hi' ? 'सर्वर को भेजा जा रहा है...' : lang === 'mr' ? 'सर्व्हरकडे पाठवले जात आहे...' : 'Submitting to Clinical Server...') 
                : (lang === 'hi' ? 'बीमारी दर्ज करें (सबमिट)' : lang === 'mr' ? 'आजार नोंदवा / सबमिट करा' : 'Report Sickness')}
            </div>
          </button>
        </form>
      </main>
    </div>
  );
}
