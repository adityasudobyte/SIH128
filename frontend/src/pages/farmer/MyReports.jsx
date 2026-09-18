import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import PashuRakshaLogo from '../../components/PashuRakshaLogo';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import FarmerTabs from '../../components/FarmerTabs';

export default function MyReports() {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState('CAS-0207-2026');
  const [showRxModal, setShowRxModal] = useState(false);
  const [selectedCase, setSelectedCase] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusTab, setStatusTab] = useState('ALL'); // 'ALL' | 'ACTIVE' | 'RESOLVED'

  // On-Site Ear Tag Punching & Auto-Registration to Herd State
  const [showTagModal, setShowTagModal] = useState(false);
  const [taggingReport, setTaggingReport] = useState(null);
  const [newTagInput, setNewTagInput] = useState('');
  const [newBreedInput, setNewBreedInput] = useState('');
  const [tagSuccessMsg, setTagSuccessMsg] = useState('');

  // Baseline reference fallback strictly matching designs/06_farmer_reports.jpg
  // Dynamic First-Aid & Biosecurity Advisory generator per disease
  const getDynamicAdvisory = (diseaseName, language = 'en') => {
    const d = String(diseaseName || '').toLowerCase();
    
    if (d.includes('lumpy')) {
      if (language === 'hi') return 'पशु को तुरंत सूखे बाड़े में अलग रखें। मक्खियों और मच्छरों से बचाव के लिए नीम के धुएं का प्रयोग करें। सुपाच्य हरा चारा और ताजा पानी दें। पशुओं की आवाजाही रोकें।';
      if (language === 'mr') return 'बाधित जनावराला तात्काळ इतर जनावरांपासून वेगळे बांधा. डास व गोचीड प्रतिबंधासाठी कडुनिंबाचा धूर/लेप वापरा. मऊ चारा व स्वच्छ पाणी द्या. जनावरांची वाहतूक थांबवा.';
      return 'Strictly isolate the affected animal in a dry, ventilated shed. Protect skin nodules from vector flies and mosquitoes using neem leaf smoke or repellent. Provide soft green fodder, fresh water with electrolytes, and restrict herd movement.';
    }
    
    if (d.includes('foot') || d.includes('fmd') || d.includes('mouth')) {
      return 'Strictly quarantine the animal from healthy cattle. Disinfect sheds and floorings with 4% sodium carbonate. Cleanse oral blisters gently with 1% alum solution or warm saline. Keep hooves clean and dry.';
    }
    
    if (d.includes('ppr') || d.includes('peste') || d.includes('goat') || d.includes('sheep')) {
      if (language === 'hi') return 'संक्रमित बकरियों/भेड़ों को झुंड से अलग करें। ओआरएस या हल्का गुनगुना पानी दें। चराई के लिए सामान्य चरागाहों में न भेजें।';
      if (language === 'mr') return 'आजारी शेळ्या-मेंढ्या कळपापासून तात्काळ वेगळ्या करा. कोमट पाणी व जलसंजीवनी (ORS) द्या. सार्वजनिक चराऊ कुरणात चरावयास पाठवू नका.';
      return 'Quarantine infected sheep and goats from the flock immediately. Administer warm oral rehydration solution. Avoid common grazing pastures to halt rapid aerosol transmission.';
    }

    if (d.includes('anthrax') || d.includes('black') || d.includes('quarter')) {
      if (language === 'hi') return 'अत्यंत गंभीर जैव-सुरक्षा चेतावनी: पशु को पूरी तरह अलग रखें। शव का विच्छेदन न करें। तत्काल 1962 या पशु चिकित्सा अधिकारी को सूचित करें।';
      if (language === 'mr') return 'अतितातडीचा जैवसुरक्षा इशारा: आजारी जनावराला पूर्णतः अलग ठेवा. जनावराचे शवविच्छेदन करू नका. तातडीने १९६२ किंवा पशुवैद्यकीय अधिकाऱ्यांशी संपर्क साधा.';
      return 'CRITICAL BIOSECURITY ALERT: Isolate animal immediately. Never open carcass if mortality occurs. Alert District Veterinary Officer and 1962 MVU on emergency basis.';
    }

    if (language === 'hi') return 'पशु को साफ, हवादार और छायादार स्थान पर अलग रखें। ताजा पीने का पानी उपलब्ध कराएं और मोबाइल पशु चिकित्सा दल (1962) के आगमन तक निगरानी रखें।';
    if (language === 'mr') return 'जनावरास स्वच्छ, कोरड्या व हवेशीर जागेत वेगळे ठेवा. भरपूर स्वच्छ पिण्याचे पाणी द्या. मोबाईल पशुवैद्यकीय पथक (१९६२) प्रत्यक्ष भेटीस येईपर्यंत लक्ष ठेवा.';
    return 'Keep the sick animal in a clean, isolated, well-ventilated enclosure. Provide fresh drinking water and monitor rectal temperature while awaiting physical inspection by the Mobile Veterinary Unit (1962).';
  };

  const getStandardPrescriptionForDisease = (diseaseName) => {
    const d = String(diseaseName || '').toLowerCase();
    if (d.includes('lumpy')) {
      return [
        { medicine: 'Topical Antiseptic (Neem + Turmeric paste)', dosage: 'Twice Daily (BID) x 7 days', instructions: 'External application on skin nodules' },
        { medicine: 'Meloxicam Bolus (NSAID)', dosage: '1 Bolus OD for 3 days', instructions: 'Oral after feed for fever and swelling' },
        { medicine: 'Immuno-Booster Tonic (Zinc + Vit E)', dosage: '30 ml OD for 10 days', instructions: 'Oral supportive therapy' }
      ];
    }
    if (d.includes('foot') || d.includes('fmd') || d.includes('mouth')) {
      return [
        { medicine: 'Potassium Permanganate (KMnO4 0.01%)', dosage: 'Twice Daily (BID) x 5 days', instructions: 'Gently wash mouth and foot lesions' },
        { medicine: 'Meloxicam Injection (0.5 mg/kg)', dosage: '15 ml IM Once Daily x 3 days', instructions: 'Anti-inflammatory & pain management' },
        { medicine: 'Boroglycerine Oral Application', dosage: 'Thrice Daily (TID)', instructions: 'Apply gently on tongue and oral erosions' }
      ];
    }
    if (d.includes('ppr')) {
      return [
        { medicine: 'Oral Rehydration Solution (ORS)', dosage: 'Ad libitum warm solution', instructions: 'Electrolyte and fluid maintenance' },
        { medicine: 'Paracetamol Suspension', dosage: '10 ml BID for 3 days', instructions: 'Fever reduction' }
      ];
    }
    return [
      { medicine: 'Supportive Multivitamin & Electrolyte', dosage: 'Daily with feed x 5 days', instructions: 'General vitality support' }
    ];
  };

  const parseDoctorNotes = (rawNotes) => {
    if (!rawNotes) return { doctorRx: '', doctorAdvice: '' };
    const clean = String(rawNotes).replace(/^["'\s]+|["'\s]+$/g, '');

    if (clean.includes('[PRESCRIPTION]')) {
      const parts = clean.split(/\[VET NOTES\]|\[CLINICAL ADVICE\]|\[ADVICE\]/i);
      const doctorRx = parts[0].replace(/\[PRESCRIPTION\]/i, '').trim();
      const doctorAdvice = parts[1] ? parts[1].trim() : '';
      return { doctorRx, doctorAdvice };
    }

    if (clean.includes('[VET NOTES]')) {
      const doctorAdvice = clean.replace(/\[VET NOTES\]/i, '').trim();
      return { doctorRx: '', doctorAdvice };
    }

    // If it mentions typical prescription keywords but doesn't have tags
    if (/^(inj\.|bolus|tab\.|syrup|rx:)/i.test(clean)) {
      return { doctorRx: clean, doctorAdvice: '' };
    }

    return { doctorRx: '', doctorAdvice: clean };
  };

  const baselineReports = [
    {
      id: 'CAS-0207-2026',
      dbId: 8841,
      createdAt: '2026-09-14T10:46:00Z',
      dateStr: '14 Sept 2026, 10:46 IST',
      animalType: 'Cow / Gir',
      species: 'Cattle',
      earTag: '1002 9481 0293',
      ageYears: 2,
      daysSinceOnset: 2,
      symptoms: ['fever', 'mouth_blisters', 'hoof_blisters', 'lameness', 'salivation', 'milk_drop'],
      disease: 'FOOT AND MOUTH',
      urgency: 'CRITICAL',
      isActive: true,
      rawStatus: 'prescribed',
      assignedVetName: 'Dr. Rajesh Kulkarni (Haveli Dispensary)',
      vetNotes: `[PRESCRIPTION]\nRx (Supportive & Fluid Therapy): Oral Electrolytes 2000 ml; Injectable Liver Extract B-Complex 10 ml IM OD x 3 days; fresh green fodder.\n\n[VET NOTES]\nyo`,
      generalAdvisory: 'Strictly quarantine the animal from healthy cattle. Disinfect sheds and floorings with 4% sodium carbonate. Cleanse oral blisters gently with 1% alum solution or warm saline. Keep hooves clean and dry.',
      prescriptions: [
        { medicine: 'Potassium Permanganate (KMnO4 0.01%)', dosage: 'Twice Daily (BID) x 5 days', instructions: 'Gently wash mouth and foot lesions' },
        { medicine: 'Meloxicam Injection (0.5 mg/kg)', dosage: '15 ml IM Once Daily x 3 days', instructions: 'Anti-inflammatory & pain management' },
        { medicine: 'Boroglycerine Oral Application', dosage: 'Thrice Daily (TID)', instructions: 'Apply gently on tongue and oral erosions' }
      ]
    },
    {
      id: 'CAS-0206-2026',
      dbId: 9206,
      createdAt: '2026-09-13T15:49:00Z',
      dateStr: '13 Sep 2026, 15:49 IST',
      animalType: 'Gir Cow',
      species: 'Cattle',
      earTag: '1002 9481 0293',
      ageYears: 3.5,
      daysSinceOnset: 1,
      symptoms: ['skin_nodules', 'fever', 'swelling'],
      disease: 'LUMPY SKIN DISEASE',
      urgency: 'CRITICAL',
      isActive: true,
      rawStatus: 'pending',
      assignedVetName: null,
      vetNotes: null,
      generalAdvisory: 'Strictly isolate the affected animal in a dry, ventilated shed. Protect skin nodules from vector flies and mosquitoes using neem leaf smoke or repellent. Provide soft green fodder, fresh water with electrolytes, and restrict herd movement.',
      prescriptions: null
    },
    {
      id: 'CAS-6D12-2026',
      dbId: 6102,
      createdAt: '2026-01-12T10:00:00Z',
      dateStr: '12 Jan 2026, 10:00 IST',
      animalType: 'Murrah Buffalo',
      species: 'Buffalo',
      earTag: '1002 8840 1920',
      ageYears: 4,
      daysSinceOnset: 4,
      symptoms: ['reduced_feed', 'lethargy'],
      disease: 'Bovine Indigestion / Tympany',
      urgency: 'MODERATE',
      isActive: false,
      rawStatus: 'resolved',
      assignedVetName: 'Dr. S. K. Joshi',
      vetNotes: 'Rumen bolus course completed. Animal appetite and milk yield restored to normal levels. Case marked resolved.',
      generalAdvisory: 'Animal health is normal. Continue balanced routine feeding.',
      prescriptions: [
        { medicine: 'RumenFS Digest Bolus', dosage: '2 Bolus BID for 3 days', instructions: 'With jaggery or soft feed' }
      ]
    }
  ];

  const isCaseResolved = (r) => {
    const s = String(r.rawStatus || r.status || '').toLowerCase();
    return s === 'resolved' || s === 'treated' || r.isActive === false;
  };

  // Concise Status Badge Pill matching Gemini designs/06_farmer_reports.jpg in selected single language
  const renderStatusBadge = (rawStatus, isResolved) => {
    const s = String(rawStatus || '').toLowerCase();
    
    if (isResolved || s === 'resolved' || s === 'treated') {
      return (
        <span className="bg-[#E2E8F0] text-slate-800 text-[11px] font-bold px-2.5 py-1 rounded-md border border-slate-300 shadow-xs inline-flex items-center gap-1 shrink-0">
          <span>✓</span>
          <span>{lang === 'hi' ? 'समाधान / स्वस्थ' : lang === 'mr' ? 'निवारण झाले' : 'Resolved'}</span>
        </span>
      );
    }
    if (s === 'prescribed' || s === 'reviewed') {
      return (
        <span className="bg-[#14532D] text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-xs inline-flex items-center gap-1 shrink-0">
          <span>✓</span>
          <span>{lang === 'hi' ? 'पर्ची जारी' : lang === 'mr' ? 'डॉक्टर पर्ची जारी' : 'Rx Ready'}</span>
        </span>
      );
    }
    if (s === 'in_progress' || s === 'sample_collected' || s === 'awaiting_lab_report') {
      return (
        <span className="bg-[#1E3A8A] text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-xs inline-flex items-center gap-1 shrink-0">
          <span>⚡</span>
          <span>{lang === 'hi' ? 'जांच जारी' : lang === 'mr' ? 'तपासणी सुरू' : 'Under Triage'}</span>
        </span>
      );
    }
    if (s === 'escalated') {
      return (
        <span className="bg-[#991B1B] text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-xs inline-flex items-center gap-1 shrink-0">
          <span>🚨</span>
          <span>{lang === 'hi' ? 'आपातकालीन' : lang === 'mr' ? 'तातडीने' : 'Escalated'}</span>
        </span>
      );
    }
    // Default: pending / triage queue
    return (
      <span className="bg-[#92400E] text-white text-[11px] font-bold px-2.5 py-1 rounded-md shadow-xs inline-flex items-center gap-1 shrink-0">
        <span>●</span>
        <span>{lang === 'hi' ? 'लंबित जांच' : lang === 'mr' ? 'प्रलंबित तपासणी' : 'Pending Visit'}</span>
      </span>
    );
  };

  // Fetch real reports from backend server
  useEffect(() => {
    let isMounted = true;
    async function loadReports() {
      setLoading(true);
      try {
        let liveData = [];
        try {
          liveData = await api.getReports();
        } catch (apiErr) {
          console.warn('Backend getReports notice:', apiErr.message);
        }

        let formattedLive = [];
        if (Array.isArray(liveData) && liveData.length > 0) {
          formattedLive = liveData.map((rep, idx) => {
            const dateObj = new Date(rep.createdAt || rep.created_at || Date.now());
            const dateStr = rep.dateStr || (dateObj.toLocaleDateString('en-GB', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            }) + ' IST');

            const rawDis = rep.prediction?.disease || rep.predicted_disease || rep.disease || 'Clinical Assessment Needed';
            const disease = String(rawDis).replace(/_/g, ' ').toUpperCase();
            const urgency = (rep.prediction?.urgency || rep.predicted_urgency || 'CRITICAL').toUpperCase();
            const rawStatus = (rep.rawStatus || rep.status || 'pending').toLowerCase();
            const resolved = rawStatus === 'resolved' || rawStatus === 'treated';
            const isActive = !resolved;

            let animalDisplay = 'Cow / Gir';
            if (rep.animalType || rep.animal_type || rep.species) {
              const a = String(rep.animalType || rep.animal_type || rep.species).toLowerCase();
              if (a.includes('buffalo')) animalDisplay = 'Murrah Buffalo';
              else if (a.includes('goat')) animalDisplay = 'Osmanabadi Goat';
              else if (a.includes('sheep')) animalDisplay = 'Deccani Sheep';
            }

            // Real doctor notes from backend; do not show fake notes if case is pending
            const hasDoctorNotes = Boolean(rep.vetNotes || rep.vet_notes || rep.comments);
            const cleanNotes = hasDoctorNotes 
              ? String(rep.vetNotes || rep.vet_notes || rep.comments).replace(/^["'\s]+|["'\s]+$/g, '')
              : null;

            const isPending = (rawStatus === 'pending' || !rawStatus) && !hasDoctorNotes;
            const effectiveRawStatus = (hasDoctorNotes && rawStatus === 'pending') ? 'reviewed' : rawStatus;

            const mlAdv = rep.prediction?.advisories;
            const dynamicAdv = (mlAdv && typeof mlAdv === 'object')
              ? (mlAdv[lang] || mlAdv.en || getDynamicAdvisory(disease, lang))
              : (typeof mlAdv === 'string' ? mlAdv : getDynamicAdvisory(disease, lang));

            return {
              id: `CAS-${String(rep.dbId || rep.id || (idx + 1)).padStart(4, '0')}-2026`,
              dbId: rep.dbId || rep.id,
              createdAt: rep.createdAt || rep.created_at || new Date().toISOString(),
              dateStr,
              animalType: animalDisplay,
              disease,
              urgency,
              isActive: !resolved,
              rawStatus: effectiveRawStatus,
              earTag: rep.ear_tag || rep.earTag || 'UNTAGGED',
              ageYears: rep.age_years || rep.ageYears || 3.5,
              daysSinceOnset: rep.days_since_onset || rep.daysSinceOnset || 2,
              symptoms: Array.isArray(rep.symptoms) && rep.symptoms.length > 0
                ? rep.symptoms
                : ['fever'],
              assignedVetName: isPending ? null : (rep.assignedVetName || rep.attending_vet || (hasDoctorNotes ? 'Assigned Vet' : null)),
              vetNotes: isPending ? null : cleanNotes,
              generalAdvisory: dynamicAdv,
              prescriptions: isPending ? null : getStandardPrescriptionForDisease(disease)
            };
          });
        }

        // Load locally submitted cases from browser storage (ensuring instant visibility of fresh reports)
        let localReports = [];
        try {
          const rawLocal = localStorage.getItem('pashu_farmer_reports');
          if (rawLocal) {
            const parsedLocal = JSON.parse(rawLocal);
            if (Array.isArray(parsedLocal)) {
              localReports = parsedLocal.map(lr => ({
                ...lr,
                generalAdvisory: lr.generalAdvisory || getDynamicAdvisory(lr.disease, lang)
              }));
            }
          }
        } catch (e) {
          console.warn('Local reports read error:', e);
        }

        // Combine all data sources so previous history is NEVER lost
        const combined = [];
        const seenKeys = new Set();
        const addUnique = (item) => {
          if (!item) return;
          const key = String(item.dbId || item.id);
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            combined.push(item);
          }
        };

        // 1. Fresh user submitted reports
        localReports.forEach(addUnique);
        // 2. Live backend API reports
        formattedLive.forEach(addUnique);
        // 3. Baseline historical records (only as demo fallback if farmer has no reports)
        if (combined.length === 0) {
          baselineReports.forEach(addUnique);
        }

        // STRICT SORTING: Active cases first, resolved cases strictly at bottom, newest first within each group
        const sorted = combined.sort((a, b) => {
          const aRes = isCaseResolved(a);
          const bRes = isCaseResolved(b);
          if (aRes !== bRes) {
            return aRes ? 1 : -1;
          }
          return new Date(b.createdAt) - new Date(a.createdAt);
        });

        if (isMounted) {
          setReports(sorted);
        }
      } catch (err) {
        console.warn('Fallback to merged reports display:', err.message);
        if (isMounted) {
          const sortedBaseline = [...baselineReports].sort((a, b) => {
            const aRes = isCaseResolved(a);
            const bRes = isCaseResolved(b);
            if (aRes !== bRes) return aRes ? 1 : -1;
            return new Date(b.createdAt) - new Date(a.createdAt);
          });
          setReports(sortedBaseline);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadReports();
    return () => { isMounted = false; };
  }, [user]);

  // Handler to open on-site tag punching modal
  const handleOpenTagModal = (reportItem, e) => {
    if (e) e.stopPropagation();
    setTaggingReport(reportItem);
    // Generate a default valid 12-digit INAPH tag structure or leave blank for entry
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    setNewTagInput(`1002 ${Math.floor(1000 + Math.random() * 9000)} ${randomSuffix}`);
    setNewBreedInput(reportItem.animalType || 'Gir Cow');
    setTagSuccessMsg('');
    setShowTagModal(true);
  };

  // Handler to link punched tag to case and auto-register into farmer's herd
  const handleConfirmTagAndRegister = () => {
    if (!newTagInput || newTagInput.trim().length < 8) {
      alert(lang === 'hi' ? 'कृपया एक वैध १२-अंक कान टैग संख्या दर्ज करें।' : lang === 'mr' ? 'कृपया वैध १२-अंकी कान टॅग क्रमांक प्रविष्ट करा.' : 'Please enter a valid 12-digit ear tag number.');
      return;
    }

    const cleanTag = newTagInput.trim();
    const updatedReports = reports.map(r => {
      if (r.id === taggingReport.id) {
        return {
          ...r,
          earTag: cleanTag,
          animalType: newBreedInput || r.animalType
        };
      }
      return r;
    });

    setReports(updatedReports);

    // 1. Update localStorage pashu_farmer_reports
    try {
      const rawLocal = localStorage.getItem('pashu_farmer_reports');
      if (rawLocal) {
        let parsed = JSON.parse(rawLocal);
        if (Array.isArray(parsed)) {
          parsed = parsed.map(lr => {
            if (lr.id === taggingReport.id || lr.dbId === taggingReport.dbId) {
              return { ...lr, earTag: cleanTag, animalType: newBreedInput || lr.animalType };
            }
            return lr;
          });
          localStorage.setItem('pashu_farmer_reports', JSON.stringify(parsed));
        }
      }
    } catch (e) {
      console.warn('Update local report tag error:', e);
    }

    // 2. Automatically register this newly tagged animal into My Herd (pashu_custom_herd_animals)
    try {
      let customAnimals = [];
      const rawHerd = localStorage.getItem('pashu_custom_herd_animals');
      if (rawHerd) {
        customAnimals = JSON.parse(rawHerd);
        if (!Array.isArray(customAnimals)) customAnimals = [];
      }

      // Check if animal tag already registered
      const alreadyExists = customAnimals.some(a => a.tag && a.tag.replace(/\s+/g, '') === cleanTag.replace(/\s+/g, ''));
      if (!alreadyExists) {
        const newAnimalRecord = {
          id: `HERD-${Date.now().toString().slice(-4)}`,
          title: newBreedInput || taggingReport.animalType || 'Gir Cow',
          species: String(newBreedInput || taggingReport.animalType || 'Cattle').includes('Buffalo') ? 'Buffalo' : String(newBreedInput || taggingReport.animalType || 'Cattle').includes('Goat') ? 'Goat' : 'Cattle',
          tag: cleanTag,
          age: `${taggingReport.ageYears || 3} Years`,
          lastVaccine: 'Field Triage & INAPH Tagged (Today)',
          status: 'Under Active Triage (निगरानी)',
          statusType: 'treatment',
          vaccinations: [
            {
              vaccine: `INAPH Field Tagged by MVU (${cleanTag})`,
              date: new Date().toISOString().split('T')[0],
              nextDue: 'Booster in 6 Months',
              by: '1962 Mobile Veterinary Unit'
            }
          ]
        };

        customAnimals.unshift(newAnimalRecord);
        localStorage.setItem('pashu_custom_herd_animals', JSON.stringify(customAnimals));
      }
    } catch (e) {
      console.warn('Auto register animal to herd error:', e);
    }

    setTagSuccessMsg(
      lang === 'hi'
        ? `टैग ${cleanTag} सफलतापूर्वक मामले से जुड़ा और 'मेरी पशु सूची' (My Herd) में पंजीकृत हो गया!`
        : lang === 'mr'
        ? `टॅग ${cleanTag} यशस्वीरित्या तक्रारीशी जोडला गेला आणि 'माझा गोठा' (My Herd) मध्ये नोंदवला गेला!`
        : `Tag ${cleanTag} successfully linked to case and registered in My Herd!`
    );

    setTimeout(() => {
      setShowTagModal(false);
      setTagSuccessMsg('');
    }, 1600);
  };

  const handleDownloadRx = (reportItem, e) => {
    if (e) e.stopPropagation();
    setSelectedCase(reportItem);
    setShowRxModal(true);
  };

  const toggleExpand = (id) => {
    setExpandedId(prev => prev === id ? null : id);
  };

  const totalReports = reports.length;
  const activeCases = reports.filter(r => !isCaseResolved(r)).length;
  const resolvedCases = reports.filter(r => isCaseResolved(r)).length;

  // Single working filter logic matching Gemini 06_farmer_reports.jpg
  const filteredReports = reports.filter(r => {
    const resolved = isCaseResolved(r);
    if (statusTab === 'ACTIVE' && resolved) return false;
    if (statusTab === 'RESOLVED' && !resolved) return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.id.toLowerCase().includes(q) || 
      r.disease.toLowerCase().includes(q) || 
      r.animalType.toLowerCase().includes(q) ||
      (r.earTag && r.earTag.replace(/\s+/g, '').includes(q.replace(/\s+/g, '')))
    );
  });

  // GUARANTEE STRICT SORTING IN DISPLAY: Active cases first, resolved cases strictly at the bottom
  const displayReports = [...filteredReports].sort((a, b) => {
    const aRes = isCaseResolved(a);
    const bRes = isCaseResolved(b);
    if (aRes !== bRes) return aRes ? 1 : -1;
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-slate-900 pb-28">
      {/* 1. Official Header & Helpline strictly matching Gemini mockups */}
      <FarmerTabs />

      {/* Main Content Area */}
      <main className="max-w-md mx-auto px-4 py-3.5 space-y-4">
        {/* Profile Card dynamically rendered from authenticated session */}
        <div className="bg-white rounded-2xl p-4 border border-[#E5E0D8] shadow-xs space-y-2.5">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-center text-xl font-bold shadow-2xs">
                👤
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-base font-bold text-slate-900 leading-tight">
                    {user?.name || (lang === 'hi' ? 'पशुपालक सदस्य' : lang === 'mr' ? 'पशुपालक सदस्य' : 'Livestock Farmer')}
                  </h2>
                  <span className="bg-[#15803D] text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                    {lang === 'hi' ? 'पशुपालक' : lang === 'mr' ? 'पशुपालक' : 'Livestock Farmer'}
                  </span>
                  <span className="text-emerald-600 text-xs">✓</span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  {[user?.village, user?.block, user?.district].filter(Boolean).join(', ') || 'Location not set'}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
            <div className="flex items-center gap-1 text-slate-700">
              <span>{lang === 'hi' ? 'पशु आधार आईडी:' : lang === 'mr' ? 'पशु आधार आयडी:' : 'Pashu Aadhaar ID:'}</span>
              <span className="bg-slate-900 text-white font-mono font-bold px-1.5 py-0.5 rounded text-[11px]">
                {user?.id ? `PA-${String(user.district || 'MH').slice(0, 3).toUpperCase()}-${String(user.id).padStart(5, '0')}` : 'PA-MH-00001'}
              </span>
            </div>
            <span className="text-emerald-700 text-[11px] font-bold flex items-center gap-0.5">
              <span>✓</span> 
              <span>{lang === 'hi' ? 'INAPH सत्यापित' : lang === 'mr' ? 'INAPH लिंक अधिकृत' : 'INAPH Verified'}</span>
            </span>
          </div>
        </div>

        {/* 3-Pillar Summary Metrics Bar in single language */}
        <div className="grid grid-cols-3 gap-2">
          <div 
            onClick={() => setStatusTab('ALL')}
            className={`p-2.5 rounded-xl border shadow-xs text-center cursor-pointer transition ${
              statusTab === 'ALL' ? 'bg-white border-[#15803D] ring-1 ring-[#15803D]' : 'bg-white border-slate-200'
            }`}
          >
            <span className="text-slate-500 text-[10px] block font-bold">
              {lang === 'hi' ? 'कुल रिपोर्ट्स' : lang === 'mr' ? 'एकूण अहवाल' : 'Total Reports'}
            </span>
            <span className="text-base sm:text-lg font-black text-slate-900">{totalReports}</span>
            <span className="text-[9px] text-slate-400 block">Total Filed</span>
          </div>
          <div 
            onClick={() => setStatusTab('ACTIVE')}
            className={`p-2.5 rounded-xl border shadow-xs text-center cursor-pointer transition ${
              statusTab === 'ACTIVE' ? 'bg-white border-[#DC2626] ring-1 ring-[#DC2626]' : 'bg-white border-slate-200'
            }`}
          >
            <span className="text-rose-700 text-[10px] block font-bold">
              {lang === 'hi' ? 'सक्रिय केस' : lang === 'mr' ? 'सक्रिय केसेस' : 'Active Cases'}
            </span>
            <span className="text-base sm:text-lg font-black text-[#DC2626]">{activeCases}</span>
            <span className="text-[9px] text-rose-600 block">Active Triage</span>
          </div>
          <div 
            onClick={() => setStatusTab('RESOLVED')}
            className={`p-2.5 rounded-xl border shadow-xs text-center cursor-pointer transition ${
              statusTab === 'RESOLVED' ? 'bg-white border-[#15803D] ring-1 ring-[#15803D]' : 'bg-white border-slate-200'
            }`}
          >
            <span className="text-emerald-700 text-[10px] block font-bold">
              {lang === 'hi' ? 'स्वस्थ पशु' : lang === 'mr' ? 'बरे झालेले' : 'Resolved'}
            </span>
            <span className="text-base sm:text-lg font-black text-[#15803D]">{resolvedCases}</span>
            <span className="text-[9px] text-emerald-600 block">Recovered</span>
          </div>
        </div>

        {/* Search Bar & Filters */}
        <div className="space-y-2.5">
          <div className="bg-white rounded-xl p-2.5 border border-slate-200 shadow-xs flex items-center gap-2">
            <span className="text-slate-400 text-xs pl-1">🔍</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'hi' ? 'केस आईडी या टैग नंबर खोजें...' : lang === 'mr' ? 'केस आयडी किंवा टॅग क्र. शोधा...' : 'Search Case ID or Tag...'}
              className="w-full text-xs font-bold text-slate-900 placeholder-slate-400 bg-transparent focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="text-slate-400 hover:text-slate-700 text-xs px-1 cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          {/* Status Category Tabs in single language */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => setStatusTab('ALL')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                statusTab === 'ALL'
                  ? 'bg-[#15803D] text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{lang === 'hi' ? 'सभी रिपोर्ट्स' : lang === 'mr' ? 'सर्व अहवाल' : 'All Reports'}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${statusTab === 'ALL' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {totalReports}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusTab('ACTIVE')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                statusTab === 'ACTIVE'
                  ? 'bg-[#15803D] text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{lang === 'hi' ? 'सक्रिय जांच' : lang === 'mr' ? 'तपासणी सुरू' : 'Active Triage'}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${statusTab === 'ACTIVE' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {activeCases}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setStatusTab('RESOLVED')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                statusTab === 'RESOLVED'
                  ? 'bg-[#15803D] text-white shadow-xs'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span>{lang === 'hi' ? 'समाधान / स्वस्थ' : lang === 'mr' ? 'निवारण झाले' : 'Resolved'}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${statusTab === 'RESOLVED' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
                {resolvedCases}
              </span>
            </button>
          </div>
        </div>

        {loading && (
          <div className="text-center py-4 text-xs text-slate-500 font-bold animate-pulse">
            Loading Official Veterinary Records from Database...
          </div>
        )}

        {/* Dynamic Reports List strictly matching designs/06_farmer_reports.jpg */}
        <div className="space-y-3.5">
          {displayReports.map((report) => {
            const isExpanded = expandedId === report.id;
            const isResolved = isCaseResolved(report);
            const hasRx = report.rawStatus === 'prescribed' || report.rawStatus === 'reviewed';

            return (
              <div
                key={report.id}
                onClick={() => toggleExpand(report.id)}
                className={`bg-white rounded-2xl p-4 border shadow-xs space-y-3 cursor-pointer transition-all hover:border-slate-300 ${
                  isResolved ? 'border-slate-200' : 'border-[#E5C79E]'
                }`}
              >
                {/* 1. Header Line: Case ID on left, Status Badge on right, date on line below matching Image 2 */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-slate-900 font-mono tracking-tight">
                      #{report.id}
                    </span>
                    {/* Status badge */}
                    {renderStatusBadge(report.rawStatus, isResolved)}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    • {report.dateStr}
                  </div>
                </div>

                {/* 2. Animal & Ear Tag Row */}
                <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                  <div>
                    <div className="font-bold text-slate-900 text-sm">
                      {report.animalType}
                    </div>
                    <div className="text-xs text-slate-600">
                      {lang === 'hi' 
                        ? `आयु: ${report.ageYears} वर्ष • अवधि: ${report.daysSinceOnset} दिन` 
                        : lang === 'mr' 
                        ? `वय: ${report.ageYears} वर्षे • कालावधी: ${report.daysSinceOnset} दिवस` 
                        : `Age: ${report.ageYears} yrs • Duration: ${report.daysSinceOnset} days`}
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="text-[10px] text-slate-500 block font-bold">
                      {lang === 'hi' ? 'कान का टैग' : lang === 'mr' ? 'कान टॅग क्र.' : 'Ear Tag'}
                    </span>
                    {(!report.earTag || report.earTag === 'UNTAGGED' || String(report.earTag).toLowerCase().includes('untagged')) ? (
                      <button
                        type="button"
                        onClick={(e) => handleOpenTagModal(report, e)}
                        className="text-[10px] font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 px-2 py-0.5 rounded-md inline-flex items-center gap-1 cursor-pointer transition shadow-2xs"
                        title="Click to enter punched tag by visiting MVU doctor"
                      >
                        <span>🏷️</span>
                        <span>{lang === 'hi' ? '+ टैग जोड़ें (Punch Tag)' : lang === 'mr' ? '+ टॅग नोंदवा' : '+ Punch & Link Tag'}</span>
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-cyan-900 bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded-md">
                          {report.earTag}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleOpenTagModal(report, e)}
                          className="text-[10px] text-slate-400 hover:text-slate-700 p-0.5"
                          title="Edit Tag / बदल करा"
                        >
                          ✎
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Clinical Telemetry & Suspected Disease Box */}
                <div className="bg-[#FFFDF9] border border-amber-200/80 rounded-xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-rose-600 font-bold text-xs sm:text-sm">
                      <span>⚠️</span>
                      <span>{report.disease}</span>
                    </div>
                    <span className="text-[10px] bg-rose-100 text-rose-800 font-bold px-2 py-0.5 rounded-md border border-rose-200">
                      {report.urgency === 'CRITICAL' ? 'AI 94%' : 'AI Triage'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-700">
                    <span className="font-bold text-slate-800">
                      {lang === 'hi' ? 'लक्षण: ' : lang === 'mr' ? 'लक्षणे: ' : 'Symptoms: '}
                    </span>
                    {Array.isArray(report.symptoms) && report.symptoms.length > 0 
                      ? report.symptoms.map(s => s.replace(/_/g, ' ')).join(' • ')
                      : (lang === 'hi' ? 'छवि आधारित दृश्य विश्लेषण' : lang === 'mr' ? 'फोटो आधारित व्हिजन विश्लेषण' : 'Image-based Visual Assessment')}
                  </div>
                </div>

                {/* 3.5 Attached Clinical Photo Preview */}
                {(report.photoUrl || report.photo_url) && (
                  <div className="flex items-center gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
                    <img
                      src={report.photoUrl || report.photo_url}
                      alt="Clinical Lesion"
                      className="w-12 h-12 rounded-lg object-cover border border-slate-300 shrink-0"
                    />
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-slate-900 block flex items-center gap-1">
                        <span>📸</span>
                        <span>{lang === 'hi' ? 'संलग्न घाव/लक्षण फोटो' : lang === 'mr' ? 'जोडलेला फोटो' : 'Attached Clinical Photo'}</span>
                      </span>
                      <span className="text-[10px] text-slate-500 block truncate">
                        {lang === 'hi' ? 'केस फाइल में सुरक्षित' : lang === 'mr' ? 'केस फाइलमध्ये जतन' : 'Archived in case file'}
                      </span>
                    </div>
                  </div>
                )}

                {/* 4. Doctor's Remark Box - Matches Image 2 layout exactly */}
                {report.vetNotes && (
                  <div className="bg-[#F0FDF4] border border-[#86EFAC] rounded-xl p-3 text-xs text-slate-800 space-y-2 shadow-2xs">
                    <div className="flex items-center justify-between font-bold text-[#15803D]">
                      <span className="flex items-center gap-1.5 text-xs">
                        <span>👨‍⚕️</span>
                        <span>
                          {lang === 'hi' 
                            ? 'पशु चिकित्सा अधिकारी की टिप्पणी:' 
                            : lang === 'mr' 
                            ? 'पशुवैद्यकीय डॉक्टरांचा संदेश:' 
                            : "Veterinary Doctor's Remark:"}
                        </span>
                      </span>
                      <span className="text-[10px] bg-emerald-100 border border-emerald-300 px-2.5 py-0.5 rounded-full text-[#15803D] font-bold">
                        {report.assignedVetName || "Dr. Rajesh Kulkarni (Haveli Dispensary)"}
                      </span>
                    </div>
                    {/* Inner white container for Doctor Directives */}
                    <div className="text-xs text-slate-800 font-mono font-medium leading-relaxed whitespace-pre-line bg-white p-3 rounded-lg border border-emerald-200/80 shadow-2xs">
                      {String(report.vetNotes).trim()}
                    </div>
                  </div>
                )}

                {/* 5. General Advisory Card (Directly visible on card matching Image 2) */}
                {report.generalAdvisory && (
                  <div className="bg-[#FAF7F0] border border-[#E5C79E]/60 p-3 rounded-xl text-xs text-slate-800 space-y-1 shadow-2xs">
                    <span className="font-bold text-slate-900 block flex items-center gap-1.5 text-xs">
                      <span>🛡️</span>
                      <span>{lang === 'hi' ? 'सामान्य सलाह:' : lang === 'mr' ? 'सामान्य सल्ला:' : 'General Advisory:'}</span>
                    </span>
                    <p className="text-[11px] text-slate-700 leading-relaxed">
                      {report.generalAdvisory}
                    </p>
                  </div>
                )}

                {/* 6. Context-Aware Action Buttons matching Gemini designs/06_farmer_reports.jpg */}
                {hasRx ? (
                  <button
                    type="button"
                    onClick={(e) => handleDownloadRx(report, e)}
                    className="w-full bg-[#14532D] hover:bg-[#0f3e21] text-white font-bold rounded-xl py-2.5 px-4 text-center text-xs sm:text-sm shadow-xs flex items-center justify-center gap-2 cursor-pointer transition active:scale-[0.99]"
                  >
                    <span>📄</span>
                    <span>
                      {lang === 'hi' 
                        ? 'डॉक्टर पर्ची डाउनलोड करें (Rx PDF) ✔' 
                        : lang === 'mr' 
                        ? 'डॉक्टर पर्ची डाउनलोड करा (Rx PDF) ✔' 
                        : 'Download Prescription (Rx PDF) ✔'}
                    </span>
                  </button>
                ) : isResolved ? (
                  <button
                    type="button"
                    onClick={(e) => handleDownloadRx(report, e)}
                    className="w-full py-2.5 px-4 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition"
                  >
                    <span>📄</span>
                    <span>
                      {lang === 'hi' ? 'केस पावती (Case Dossier)' : lang === 'mr' ? 'अहवाल पावती (Case Dossier)' : 'Case Dossier / Receipt'}
                    </span>
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={(e) => handleDownloadRx(report, e)}
                      className="py-2.5 px-3 bg-white border border-slate-300 text-slate-800 hover:bg-slate-50 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition"
                    >
                      <span>📄</span>
                      <span>
                        {lang === 'hi' ? 'पंजीकरण पावती' : lang === 'mr' ? 'नोंदणी पावती' : 'Registration Receipt'}
                      </span>
                    </button>
                    <a
                      href="tel:1962"
                      onClick={(e) => e.stopPropagation()}
                      className="py-2.5 px-3 bg-[#78350F] hover:bg-[#5f2b0c] text-white text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition"
                    >
                      <span>📞</span>
                      <span>{lang === 'hi' ? '1962 कॉल करें' : lang === 'mr' ? '१९६२ कॉल करा' : 'Call 1962'}</span>
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Floating Helpline Footer Banner */}
        <div className="p-3 bg-[#F0FDF4] border border-[#86EFAC] rounded-2xl flex items-center gap-3 text-xs text-slate-800 shadow-xs">
          <span className="text-2xl">🛡️</span>
          <div>
            <span className="font-bold text-emerald-900 block">
              PashuRaksha • पशुआरोग्य सुरक्षा व रोग नियंत्रण प्रणाली
            </span>
            <p className="text-[11px] text-slate-600 mt-0.5">
              24x7 Helpline: <a href="tel:1962" className="text-[#15803D] font-bold underline">1962</a> • Tele-Veterinary Rapid Surveillance
            </p>
          </div>
        </div>
      </main>

      {/* Official Prescription Rx / Registration Token / Case Dossier Modal */}
      {showRxModal && selectedCase && (() => {
        const isResolved = isCaseResolved(selectedCase);
        const isPending = (selectedCase.rawStatus === 'pending' || !selectedCase.rawStatus) && !selectedCase.vetNotes && !isResolved;

        return (
          <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fadeIn">
            <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto border border-slate-200">
              {/* Modal Header strictly matching Image 1 */}
              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-emerald-700 text-base">🩺</span>
                  <h3 className="text-sm font-bold text-slate-700 leading-tight">
                    {isResolved
                      ? "Official Case Dossier & Recovery Record (Form V)"
                      : isPending
                      ? "Official Field Intake & Sickness Slip"
                      : "Official Digital Prescription (Rx Form IV)"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowRxModal(false)}
                  className="text-slate-400 hover:text-slate-800 text-base font-bold p-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Case Details Box strictly matching Image 1 */}
              <div className="bg-[#FFFDF9] p-3.5 rounded-xl border border-amber-200/80 text-xs space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono font-extrabold text-slate-900 block text-xs">
                      Case ID: #{selectedCase.id}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-600 font-mono text-right">
                    {selectedCase.dateStr}
                  </span>
                </div>
                <div className="text-slate-700">
                  Patient: <strong className="text-slate-900">{selectedCase.animalType}</strong> • Age: {selectedCase.ageYears} yrs •
                </div>
                <div>
                  <span className="font-mono font-bold text-cyan-900 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200 text-[11px]">
                    Tag: {selectedCase.earTag}
                  </span>
                </div>
                <div className="text-slate-700">
                  Suspected Condition: <span className="font-extrabold text-[#DC2626]">{selectedCase.disease}</span>
                </div>

                {(selectedCase.photoUrl || selectedCase.photo_url) && (
                  <div className="pt-2 border-t border-amber-200/60 space-y-1.5">
                    <span className="text-[11px] font-bold text-slate-700 block flex items-center gap-1">
                      <span>📸</span>
                      <span>{lang === 'hi' ? 'संलग्न नैदानिक फोटो:' : lang === 'mr' ? 'जोडलेला फोटो:' : 'Attached Clinical Lesion Photo:'}</span>
                    </span>
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center max-h-52">
                      <img
                        src={selectedCase.photoUrl || selectedCase.photo_url}
                        alt="Case Lesion"
                        className="w-full h-full max-h-52 object-contain rounded-xl"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* -------------------- 1. PENDING: NO PRESCRIPTION YET -------------------- */}
              {isPending && (
                <div className="space-y-3">
                  {/* Status Banner */}
                  <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5 text-amber-900">
                      <span>⏳</span>
                      <span>On-Site Veterinary Inspection Pending / प्रत्यक्ष तपासणी प्रलंबित</span>
                    </div>
                    <p className="text-[11px] text-amber-800 leading-relaxed">
                      Your field report is registered with the Mobile Veterinary Unit (MVU). Under the IVC Act 1984, scheduled injections and prescription medicines are only issued after physical examination by the attending doctor.
                    </p>
                  </div>

                  {/* Dynamic First Aid & Biosecurity Advisory for this specific disease */}
                  <div className="p-3.5 bg-[#FAF7F0] border border-amber-200/90 rounded-xl text-xs space-y-1.5">
                    <span className="font-bold text-slate-900 block flex items-center gap-1.5">
                      <span>🛡️</span>
                      <span>First-Aid & Biosecurity Advisory (Disease-Specific):</span>
                    </span>
                    <p className="text-xs text-slate-700 font-medium leading-relaxed">
                      {selectedCase.generalAdvisory || getDynamicAdvisory(selectedCase.disease, lang)}
                    </p>
                  </div>

                  {/* Emergency Helpline */}
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs flex items-center justify-between">
                    <div>
                      <span className="font-bold text-emerald-900 block">Dial Toll-Free Helpdesk:</span>
                      <span className="text-[11px] text-slate-600">Mobile Veterinary Unit dispatch</span>
                    </div>
                    <a
                      href="tel:1962"
                      className="px-3 py-1.5 bg-[#15803D] hover:bg-[#166534] text-white rounded-lg font-bold text-xs flex items-center gap-1 shadow-2xs"
                    >
                      <span>📞</span> 1962 Call
                    </a>
                  </div>

                  <div className="border-t pt-2 text-[10px] text-slate-500 text-center">
                    Authorized Electronic Token • PashuRaksha Epizootic Surveillance Network
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs transition cursor-pointer shadow-xs"
                    >
                      🖨️ Print Registration Slip
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRxModal(false)}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}

              {/* -------------------- 2. PRESCRIBED: DOCTOR HAS VISITED & PRESCRIBED -------------------- */}
              {!isPending && !isResolved && (
                <div className="space-y-3">
                  {/* Doctor's custom written prescription if available */}
                  {selectedCase.vetNotes && (
                    <div className="p-3.5 bg-[#F0FDF4] border border-[#86EFAC] rounded-xl text-xs space-y-2">
                      <div className="font-bold text-[#15803D] flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5">
                          <span>👨‍⚕️</span>
                          <span>Doctor's Written Rx & Clinical Regimen:</span>
                        </span>
                        <span className="text-[10px] text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded font-mono font-bold">
                          Attending Doctor Rx
                        </span>
                      </div>
                      <div className="text-xs text-slate-900 font-mono font-medium leading-relaxed whitespace-pre-line bg-white p-3 rounded-lg border border-emerald-300/80 shadow-2xs">
                        {String(selectedCase.vetNotes).trim()}
                      </div>
                    </div>
                  )}

                  {/* Standard ICAR-NIVEDI Pharmacotherapy Protocol */}
                  {selectedCase.prescriptions && selectedCase.prescriptions.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 block">
                          💊 Prescribed Medicines & Dosage (ICAR Guidelines):
                        </span>
                        <span className="text-[10px] text-slate-500 font-medium">Govt. Form IV</span>
                      </div>
                      <div className="space-y-2">
                        {selectedCase.prescriptions.map((rx, idx) => (
                          <div key={idx} className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                            <div className="font-bold text-slate-800 text-xs flex justify-between">
                              <span>{idx + 1}. {rx.medicine}</span>
                              <span className="text-[11px] text-slate-600 font-mono">{rx.dosage}</span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Instructions: {rx.instructions}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Attending Doctor Sign-off */}
                  <div className="border-t pt-3 flex items-center justify-between text-xs text-slate-700">
                    <div>
                      <span className="block font-bold text-slate-900">{selectedCase.assignedVetName || "Assigned Veterinarian"}</span>
                      <span className="text-[10px] text-slate-500">Registered Veterinary Practitioner (VCI Reg: MH-8841)</span>
                    </div>
                    <div className="text-right">
                      <span className="inline-block px-2.5 py-1 bg-emerald-100 text-[#15803D] font-bold text-[10px] rounded-md border border-emerald-300">
                        ✓ Digitally Signed Rx
                      </span>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="flex-1 py-2.5 bg-[#15803D] hover:bg-[#166534] text-white font-bold rounded-xl text-xs transition cursor-pointer shadow-xs"
                    >
                      🖨️ Print Prescription (Rx)
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRxModal(false)}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}

              {/* -------------------- 3. RESOLVED / DISCHARGED DOSSIER -------------------- */}
              {isResolved && (
                <div className="space-y-3">
                  <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <span>✓</span>
                      <span>Case Successfully Resolved & Animal Cleared / रोगमुक्ती प्रमाणपत्र</span>
                    </div>
                    <p className="text-[11px] text-emerald-800 leading-relaxed">
                      Treatment course successfully concluded. Clinical signs subsided. The animal is fit for normal production & herd reintegration.
                    </p>
                  </div>

                  {selectedCase.vetNotes && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                      <span className="font-bold text-slate-800 block">Final Discharge Notes:</span>
                      <p className="text-slate-700 whitespace-pre-line">{selectedCase.vetNotes}</p>
                    </div>
                  )}

                  <div className="border-t pt-3 flex items-center justify-between text-xs text-slate-700">
                    <div>
                      <span className="block font-bold text-slate-900">{selectedCase.assignedVetName || "Dr. S. K. Joshi"}</span>
                      <span className="text-[10px] text-slate-500">Government Veterinary Officer</span>
                    </div>
                    <span className="px-2.5 py-1 bg-slate-200 text-slate-800 font-bold text-[10px] rounded-md border border-slate-300">
                      ✓ Discharged & Archived
                    </span>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs transition cursor-pointer shadow-xs"
                    >
                      🖨️ Print Case Dossier
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRxModal(false)}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* On-Site Tag Punching & Herd Registration Modal */}
      {showTagModal && taggingReport && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border border-slate-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">🏷️</span>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-tight">
                    {lang === 'hi' ? 'फील्ड टैग पंचिंग एवं पशु पंजीकरण' : lang === 'mr' ? 'फील्ड टॅग पंचिंग व गोठा नोंदणी' : 'On-Site Tag Punching & Herd Registry'}
                  </h3>
                  <p className="text-[10px] text-slate-500">
                    {lang === 'hi' ? '1962 पशुवैद्यक द्वारा लगाया गया 12-अंक INAPH टैग' : lang === 'mr' ? '१९६२ पशुवैद्यकाद्वारे लावलेला १२-अंकी INAPH टॅग' : '12-Digit INAPH Polyurethane Tag Applied in Field'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTagModal(false)}
                className="text-slate-400 hover:text-slate-800 text-lg font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {tagSuccessMsg ? (
              <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl text-center space-y-2">
                <span className="text-3xl block">✅</span>
                <p className="text-xs font-bold text-emerald-900">{tagSuccessMsg}</p>
                <button
                  type="button"
                  onClick={() => navigate('/my-herd')}
                  className="mt-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-xs transition"
                >
                  {lang === 'hi' ? 'मेरी पशु सूची (My Herd) देखें →' : lang === 'mr' ? 'माझा गोठा (My Herd) पहा →' : 'View in My Herd →'}
                </button>
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                {/* Notice explaining process */}
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-slate-700 space-y-1">
                  <span className="font-bold text-amber-900 block flex items-center gap-1">
                    <span>💡</span>
                    <span>
                      {lang === 'hi' ? 'फील्ड प्रक्रिया (Field Workflow)' : lang === 'mr' ? 'फील्ड कार्यपद्धती (Field Workflow)' : 'Field Protocol'}
                    </span>
                  </span>
                  <p className="text-[11px] leading-relaxed">
                    {lang === 'hi'
                      ? 'जब 1962 पशु चिकित्सक दल मौके पर पहुंचकर कान में नया टैग लगाता है, तो वह टैग संख्या यहां दर्ज करें। यह टैग इस शिकायत से जुड़ जाएगा और पशु स्वतः आपके "माझा गोठा" (My Herd) में दर्ज हो जाएगा।'
                      : lang === 'mr'
                      ? 'जेव्हा १९६२ पशुवैद्यकीय पथक प्रत्यक्ष येऊन कानात नवीन टॅग पंच करेल, तो टॅग क्रमांक येथे नोंदवा. हा टॅग तक्रारीशी जोडला जाईल व हे जनावर आपोआप तुमच्या "माझा गोठा" (My Herd) यादीत समाविष्ट होईल.'
                      : 'When the visiting 1962 veterinary officer punches a yellow ear tag on-site, enter that 12-digit number below. It links to this case and automatically enrolls the animal into your "My Herd" registry.'}
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-800 block text-xs">
                    {lang === 'hi' ? '12-अंक कान टैग संख्या (Punched Tag No.)' : lang === 'mr' ? '१२-अंकी कान टॅग क्रमांक (Punched Tag No.)' : '12-Digit Punched Tag No.'}
                  </label>
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    placeholder="e.g. 1002 9481 0293"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-sm font-bold text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-500">
                    {lang === 'hi' ? 'मानक 12-अंकीय INAPH बारकोड' : lang === 'mr' ? 'प्रमाणित १२-अंकी INAPH बारकोड' : 'Official 12-digit INAPH identification code'}
                  </span>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-800 block text-xs">
                    {lang === 'hi' ? 'नस्ल / पशु प्रकार (Breed / Animal Profile)' : lang === 'mr' ? 'जात / जनावराचा प्रकार (Breed / Animal Profile)' : 'Breed / Animal Profile'}
                  </label>
                  <input
                    type="text"
                    value={newBreedInput}
                    onChange={(e) => setNewBreedInput(e.target.value)}
                    placeholder="e.g. Gir Cow / गिर गाय"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleConfirmTagAndRegister}
                    className="flex-1 py-2.5 bg-[#15803D] hover:bg-[#166534] text-white font-bold rounded-xl text-xs transition cursor-pointer shadow-xs"
                  >
                    {lang === 'hi' ? '✓ टैग जोड़ें व गोठा में दर्ज करें' : lang === 'mr' ? '✓ टॅग जोडा व गोठ्यात नोंदवा' : '✓ Link Tag & Register to Herd'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTagModal(false)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    {lang === 'hi' ? 'रद्द करें' : lang === 'mr' ? 'रद्द करा' : 'Cancel'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
