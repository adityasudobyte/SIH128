import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import FarmerTabs from '../../components/FarmerTabs';

export default function ReportResult() {
  const { lang } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const report = location.state?.report || {
    id: 'CAS-8F92-2026',
    predicted_disease: 'foot_and_mouth',
    disease_confidence: 94,
    predicted_urgency: 'critical',
    district: 'Pune'
  };

  const caseId = report.id || 'CAS-8F92-2026';
  const confidence = location.state?.confidence || report.disease_confidence || report.prediction?.confidence || 92;
  const earTag = location.state?.earTag || report.ear_tag || report.earTag || 'UNTAGGED';
  const isUntagged = !earTag || earTag === 'UNTAGGED' || String(earTag).toLowerCase().includes('untagged');
  const animalType = location.state?.animalType || report.animal_type || report.species || 'cattle';
  const vaccinationStatus = location.state?.vaccinationStatus || report.vaccination_status || report.vaccinationStatus || 'yes';
  const daysSinceOnset = location.state?.daysSinceOnset || report.days_since_onset || report.daysSinceOnset || 2;
  const ageYears = report.age_years || location.state?.ageYears || 3.5;
  const symptoms = location.state?.symptoms || report.symptoms || ['fever', 'mouth_blisters'];
  const customRationale = location.state?.rationale || report.rationale || '';

  const rawDisease = String(
    report.predicted_disease || 
    report.prediction?.disease || 
    location.state?.mlResult?.disease || 
    'foot_and_mouth'
  ).toLowerCase();

  // Symptom Localization Dictionary
  const symptomDict = {
    fever: { hi: 'तेज बुखार', mr: 'अति तीव्र ताप', en: 'High Fever', icon: '🔥' },
    mouth_blisters: { hi: 'मुंह में छाले/घाव', mr: 'तोंडात फोड / व्रण', en: 'Mouth Ulcers / Blisters', icon: '👄' },
    salivation: { hi: 'लार टपकना', mr: 'लाळ गळणे', en: 'Excessive Drooling', icon: '💧' },
    hoof_blisters: { hi: 'खुर में घाव', mr: 'खुरात जखमा', en: 'Hoof Lesions', icon: '🦶' },
    lameness: { hi: 'लंगड़ापन', mr: 'लंगडेपणा', en: 'Lameness', icon: '🦿' },
    skin_nodules: { hi: 'त्वचा पर गांठें', mr: 'त्वचेवर गाठी', en: 'Skin Nodules', icon: '🔘' },
    swelling: { hi: 'शरीर पर सूजन', mr: 'शरीरावर सूज', en: 'Body Swelling', icon: '🩹' },
    nasal_discharge: { hi: 'नाक से स्राव', mr: 'नाकातून स्त्राव', en: 'Nasal Discharge', icon: '👃' },
    eye_discharge: { hi: 'आंखों से स्राव', mr: 'डोळ्यातून पाणी', en: 'Eye Discharge', icon: '👁️' },
    coughing: { hi: 'खांसी', mr: 'खोकला', en: 'Coughing', icon: '🗣️' },
    breathing_issues: { hi: 'सांस लेने में तकलीफ', mr: 'धाप लागणे', en: 'Labored Breathing', icon: '🫁' },
    diarrhea: { hi: 'पतला दस्त', mr: 'पातळ जुलाब', en: 'Watery Diarrhea', icon: '🚽' },
    reduced_feed: { hi: 'चारा कम खाना', mr: 'चारा न खाणे', en: 'Reduced Feed Intake', icon: '🌾' },
    lethargy: { hi: 'सुस्ती / कमजोरी', mr: 'तीव्र अशक्तपणा', en: 'Severe Lethargy', icon: '💤' },
    milk_drop: { hi: 'दूध उत्पादन में गिरावट', mr: 'दूध उत्पादनात घट', en: 'Sudden Milk Drop', icon: '🥛' }
  };

  // Dynamic Disease Name mapping & Advisories in current selected language
  const getDiseaseInfo = () => {
    if (rawDisease.includes('lumpy') || rawDisease.includes('nodule') || rawDisease.includes('lsd')) {
      return {
        name: lang === 'hi' ? 'लम्पी त्वचा रोग (LSD)' : lang === 'mr' ? 'लम्पी त्वचा रोग (LSD)' : 'Lumpy Skin Disease (LSD)',
        urgency: 'critical',
        defaultRationale: lang === 'hi'
          ? 'त्वचा पर गोल सख्त गांठें एवं सूजन कैप्रीपॉक्स वायरस (LSD) के विशिष्ट नैदानिक प्रमाण हैं।'
          : lang === 'mr'
          ? 'त्वचेवरील गोल कडक गाठी व सूज ही लम्पी त्वचा रोगाची (कॅप्रीपॉक्सव्हायरस) प्रमुख लक्षणे आहेत.'
          : 'Circumscribed cutaneous nodules across the hide represent pathognomonic lesions of Capripoxvirus (Lumpy Skin Disease).',
        advisories: [
          lang === 'hi' 
            ? 'बीमार पशु को अन्य स्वस्थ पशुओं से तुरंत अलग हवादार व सूखे बाड़े में रखें।'
            : lang === 'mr'
            ? 'बाधित जनावराला इतर निरोगी जनावरांपासून तात्काळ कोरड्या व हवेशीर गोठ्यात वेगळे करा.'
            : 'Strictly quarantine the affected animal in a dry, well-ventilated shed.',
          lang === 'hi'
            ? 'मक्खियों, मच्छरों और किलनी से बचाव के लिए बाड़े में नीम के पत्तों का धुआं करें।'
            : lang === 'mr'
            ? 'डास, माश्या आणि गोचीड नियंत्रणासाठी कडुलिंबाच्या पाल्याची धुरी करा किंवा सुरक्षित कीटकनाशक वापरा.'
            : 'Control vector flies and mosquitoes using neem leaf smoke or approved repellents.',
          lang === 'hi'
            ? 'त्वचा की गांठों पर हल्दी और नीम के तेल का लेप लगाएं; सुपाच्य हरा चारा व ताजा पानी दें।'
            : lang === 'mr'
            ? 'त्वचेवरील गाठींवर हळद व कडुनिंबाच्या तेलाचा लेप लावा; मऊ चारा व भरपूर स्वच्छ पाणी द्या.'
            : 'Apply topical neem and turmeric on skin nodules; provide soft fodder and fresh water.'
        ]
      };
    }

    if (rawDisease.includes('ppr') || rawDisease.includes('peste') || (animalType === 'goat' || animalType === 'sheep')) {
      return {
        name: lang === 'hi' ? 'पीपीआर (बकरियों की महामारी)' : lang === 'mr' ? 'पेस्टे डेस पेटिट्स रुमिनंट्स (PPR)' : 'Peste des Petits Ruminants (PPR)',
        urgency: 'critical',
        defaultRationale: lang === 'hi'
          ? 'छोटे जुगाली करने वाले पशुओं में दस्त व नासिका स्राव मोरबिलीवायरस (PPR) का संकेत है।'
          : lang === 'mr'
          ? 'शेळ्या-मेंढ्यांमधील तीव्र पातळ जुलाब व नाकातून स्त्राव हा पीपीआर संसर्गाचा संकेत आहे.'
          : 'Catarrhal oculonasal discharge with acute scour in small ruminants points to Morbillivirus (PPR).',
        advisories: [
          lang === 'hi'
            ? 'संक्रमित बकरियों/भेड़ों को झुंड से तुरंत अलग बाड़े में रखें।'
            : lang === 'mr'
            ? 'बाधित शेळ्या-मेंढ्यांना इतर कळपापासून तात्काळ वेगळे करा.'
            : 'Quarantine infected sheep and goats from the flock immediately.',
          lang === 'hi'
            ? 'नाक और आंखों से बहने वाले स्राव को गुनगुने पानी और साफ कपड़े से साफ करें।'
            : lang === 'mr'
            ? 'नाका-तोंडातील स्त्राव कोमट पाण्याने स्वच्छ पुसून घ्या.'
            : 'Clean nasal and ocular discharge gently with warm saline solution.',
          lang === 'hi'
            ? 'पशु को ओआरएस (ORS) या हल्का गुनगुना पानी दें; सार्वजनिक चरागाहों में न भेजें।'
            : lang === 'mr'
            ? 'जनावरास जलसंजीवनी (ORS) किंवा गुळ-पाण्याचे द्रावण पाजा; चराऊ कुरणात पाठवू नका.'
            : 'Administer warm electrolyte fluid (ORS); strictly avoid common grazing pastures.'
        ]
      };
    }

    if (rawDisease.includes('respiratory') || rawDisease.includes('pneumonia')) {
      return {
        name: lang === 'hi' ? 'बोवाइन रेस्पिरेटरी डिजीज (न्यूमोनिया)' : lang === 'mr' ? 'तीव्र श्वसनदाह / न्यूमोनिया' : 'Bovine Respiratory Disease (Pneumonia)',
        urgency: 'critical',
        defaultRationale: lang === 'hi'
          ? 'तेज सांस लेना (धाप) और लगातार खांसी फेफड़ों में गंभीर संक्रमण का संकेत है।'
          : lang === 'mr'
          ? 'वेगाने श्वास घेणे (धाप) व खोकला हा फुफ्फुसातील गंभीर संसर्गाचा पुरावा आहे.'
          : 'Labored breathing with persistent coughing indicates severe lower respiratory tract consolidation.',
        advisories: [
          lang === 'hi' ? 'पशु को ठंडी हवा और नमी से बचाएं, सूखे स्थान पर रखें।' : lang === 'mr' ? 'जनावराला थंड वारे आणि दमट हवेपासून दूर कोरड्या जागेत ठेवा.' : 'Keep animal in a dry, draft-free sheltered enclosure.',
          lang === 'hi' ? 'गले और छाती पर गर्म सिकाई करें; सुपाच्य गुनगुना दलिया दें।' : lang === 'mr' ? 'छाती व मानेला हलकी उब द्या; कोमट पाणी व पातळ पेज द्या.' : 'Provide warm drinking water and easily digestible gruel.',
          lang === 'hi' ? '1962 पशु चिकित्सक के आने तक चलने-फिरने से रोकें।' : lang === 'mr' ? 'डॉक्टर येईपर्यंत जनावराची हालचाल पूर्ण थांबवा.' : 'Keep animal calm and resting until veterinary arrival.'
        ]
      };
    }

    if (rawDisease.includes('indigestion') || rawDisease.includes('tympany') || rawDisease.includes('bloat')) {
      return {
        name: lang === 'hi' ? 'अपच एवं अफारा (पेट फूलना)' : lang === 'mr' ? 'जनावरांमधील अपचन व पोटफुगी' : 'Bovine Indigestion & Tympany',
        urgency: 'moderate',
        defaultRationale: lang === 'hi'
          ? 'चारा न खाना एवं जुगाली बंद होना रूमेन में अपच और गैस भरने का संकेत है।'
          : lang === 'mr'
          ? 'चारा न खाणे व रवंथ बंद होणे हे जठरातील अपचन व वायू (गॅस) साचल्याचे लक्षण आहे.'
          : 'Suspended rumination and anorexia indicate acute ruminal indigestion or mild bloat.',
        advisories: [
          lang === 'hi'
            ? 'भारी दाना व पचने में कठिन खुराक देना तुरंत बंद करें।'
            : lang === 'mr'
            ? 'धान्य किंवा पचायला जड असणारा खुराक देणे तात्काळ थांबवा.'
            : 'Immediately suspend heavy grain concentrate and fermentable feed.',
          lang === 'hi'
            ? 'पशु को धीरे-धीरे टहलाएं और बाईं कोख पर हल्की मालिश करें।'
            : lang === 'mr'
            ? 'जनावराला हळूहळू चालवा आणि डाव्या कुशीला हलका मसाज करा.'
            : 'Encourage slow walking and gentle massage of the left flank.',
          lang === 'hi'
            ? 'पशु को ताजा पानी दें और डॉक्टर के आने तक आराम करने दें।'
            : lang === 'mr'
            ? 'जनावरास स्वच्छ पिण्याचे पाणी द्या आणि डॉक्टरांच्या भेटीपर्यंत शांत ठेवा.'
            : 'Offer clean drinking water and keep the animal resting in shade.'
        ]
      };
    }

    if (rawDisease.includes('pyrexia') || rawDisease.includes('fever')) {
      return {
        name: lang === 'hi' ? 'बोवाइन वायरल पायरेक्सिया (अति तीव्र बुखार)' : lang === 'mr' ? 'तीव्र विषाणूजन्य ताप (पायरेक्सिया)' : 'Bovine Viral Pyrexia (Acute Fever)',
        urgency: 'high',
        defaultRationale: lang === 'hi'
          ? 'बिना छालों या गांठों के केवल तेज बुखार प्रारंभिक वायरल अथवा प्रोटोजोअल संक्रमण दर्शाता है।'
          : lang === 'mr'
          ? 'फोड किंवा गाठींशिवाय केवळ तीव्र ताप हा प्राथमिक विषाणूजन्य अथवा गोचीड तापाचा संशय दर्शवतो.'
          : 'Systemic pyrexia without pathognomonic vesicular lesions indicates early viral infection or tick-borne disease.',
        advisories: [
          lang === 'hi' ? 'पशु के सिर व शरीर पर ठंडा पानी डालें और छायादार बाड़े में रखें।' : lang === 'mr' ? 'जनावराच्या कपाळावर थंड पाण्याच्या पट्ट्या ठेवा व थंड सावलीत बांधा.' : 'Apply cold water compresses on forehead and house in well-ventilated shade.',
          lang === 'hi' ? 'इलेक्ट्रोलाइट्स युक्त ताजा पानी प्रचुर मात्रा में दें।' : lang === 'mr' ? 'भरपूर स्वच्छ पिण्याचे पाणी व इलेक्ट्रॉल द्या.' : 'Ensure continuous access to fresh water with electrolytes.',
          lang === 'hi' ? 'पशु चिकित्सक के आने तक कोई भी एंटीबायोटिक अपने मन से न दें।' : lang === 'mr' ? 'डॉक्टरांच्या सल्ल्याशिवाय स्वतः कोणतेही प्रतिजैविक (अँटीबायोटिक) देऊ नका.' : 'Do not self-medicate with scheduled drugs before physical examination.'
        ]
      };
    }

    // Default: Foot-and-Mouth Disease (FMD)
    return {
      name: lang === 'hi' ? 'खुरपका-मुंहपका रोग (FMD)' : lang === 'mr' ? 'लाळ्या खुरकूत रोग (FMD)' : 'Foot-and-Mouth Disease (FMD)',
      urgency: 'critical',
      defaultRationale: lang === 'hi'
        ? 'मुंह/जीभ पर छाले एवं खुरों में घाव खुरपका-मुंहपका (FMD) के एफथोवायरस संक्रमण की स्पष्ट पुष्टि करते हैं।'
        : lang === 'mr'
        ? 'जीभ, तोंडात फोड / व्रण व खुरातील जखमा हे लाळ्या खुरकूत (FMD) आजाराचे थेट लक्षण आहे.'
        : 'Epitheliotropic vesicles on oral mucosa and interdigital cleft indicate Aphthovirus (Foot-and-Mouth Disease).',
      advisories: [
        lang === 'hi'
          ? 'बीमार पशु को अन्य स्वस्थ पशुओं से तुरंत अलग (क्वारंटीन) करें।'
          : lang === 'mr'
          ? 'आजारी जनावराला इतर निरोगी जनावरांपासून ताबडतोब वेगळे (Quarantine) करा.'
          : 'Immediately isolate the sick animal from the rest of the healthy herd.',
        lang === 'hi'
          ? 'मुंह और खुरों के छालों को पोटेशियम परमैंगनेट (KMnO4) या फिटकरी के पानी से दिन में दो बार धोएं।'
          : lang === 'mr'
          ? 'तोंड व खूर पोटॅशियम परमँगनेट (KMnO4) किंवा तुरटीच्या पाण्याने दिवसातून २ वेळा स्वच्छ धुवा.'
          : 'Gently cleanse oral ulcers and foot lesions twice daily with mild KMnO4 or alum solution.',
        lang === 'hi'
          ? 'पशु को मुलायम हरा चारा और पर्याप्त साफ पानी दें; चलना-फिरना सीमित रखें।'
          : lang === 'mr'
          ? 'जनावराला मऊ हिरवा चारा व भरपूर स्वच्छ पाणी द्या; जनावरांची हालचाल तात्काळ मर्यादित करा.'
          : 'Provide soft green fodder and fresh water; strictly restrict animal movement.'
      ]
    };
  };

  const diseaseInfo = getDiseaseInfo();
  const rationaleText = customRationale || diseaseInfo.defaultRationale;

  // Animal species name in clean language
  const getAnimalName = () => {
    const a = String(animalType).toLowerCase();
    if (a.includes('buffalo')) return lang === 'hi' ? 'मुर्राह भैंस' : lang === 'mr' ? 'मुर्रा म्हैस' : 'Murrah Buffalo';
    if (a.includes('goat')) return lang === 'hi' ? 'उस्मानाबादी बकरी' : lang === 'mr' ? 'उस्मानाबादी शेळी' : 'Osmanabadi Goat';
    if (a.includes('sheep')) return lang === 'hi' ? 'दख्खनी भेड़' : lang === 'mr' ? 'दख्खनी मेंढी' : 'Deccani Sheep';
    return lang === 'hi' ? 'गीर गाय' : lang === 'mr' ? 'गीर गाय' : 'Gir Cow';
  };

  // DIVA (Differentiating Infected from Vaccinated Animals) Logic
  const getDivaEvaluation = () => {
    if (vaccinationStatus === 'yes') {
      return {
        statusText: lang === 'hi' ? 'टीकाकरण निष्प्रभावी (ब्रेकथ्रू संशय)' : lang === 'mr' ? 'लसीकरण निष्प्रभ (ब्रेकथ्रू संशय)' : 'Suspected Vaccine Breakthrough',
        badgeClass: 'bg-rose-100 text-rose-800 border-rose-300',
        badgeIcon: '🔴',
        note: lang === 'hi'
          ? `इस पशु का 6 माह में टीकाकरण होने के बाद भी तीव्र लक्षण मिले हैं। अतः डीवा (DIVA) मानक के अनुसार संभावित 'टीकाकरण निष्प्रभावी' चिन्हित किया गया है। तातडीचे विलगीकरण अनिवार्य।`
          : lang === 'mr'
          ? `या जनावराचे मागील ६ महिन्यांत लसीकरण झालेले असतानाही लक्षणे आढळल्याने डिव्हा (DIVA) निकषांनुसार 'लसीकरण निष्प्रभ' नोंदवले आहे. तातडीचे विलगीकरण व नमुना तपासणी आवश्यक.`
          : 'Acute clinical symptoms detected despite past vaccination. Potential vaccine breakthrough; priority field isolation and serological verification required.'
      };
    }
    if (vaccinationStatus === 'no') {
      return {
        statusText: lang === 'hi' ? 'अलसीकृत पशुधन में संक्रमण' : lang === 'mr' ? 'अलसीकृत जनावरातील संसर्ग' : 'Field Infection in Unvaccinated Animal',
        badgeClass: 'bg-amber-100 text-amber-800 border-amber-300',
        badgeIcon: '⚠️',
        note: lang === 'hi'
          ? 'यह पशु टीकाकृत नहीं है। अलसीकृत पशु संसर्ग के प्रति अतिसंवेदनशील होते हैं। रोगी पशु को अलग रखें तथा शेष पशुओं का रिंग-टीकाकरण कराएं।'
          : lang === 'mr'
          ? 'हे जनावर अलसीकृत असल्याने संसर्गाचा धोका अधिक आहे. आजारी जनावरास वेगळे ठेवा व निरोगी जनावरांचे तातडीने लसीकरण करा.'
          : 'High susceptibility due to naive vaccination status. Restrict herd movement and initiate ring vaccination for healthy stock.'
      };
    }
    return {
      statusText: lang === 'hi' ? 'टीकाकरण इतिहास अनिर्धारित' : lang === 'mr' ? 'लसीकरण इतिहास अनिश्चित' : 'Unverified Vaccination History',
      badgeClass: 'bg-slate-100 text-slate-800 border-slate-300',
      badgeIcon: 'ℹ️',
      note: lang === 'hi'
        ? 'टीकाकरण की पूर्व जानकारी उपलब्ध नहीं है। पशु चिकित्सक द्वारा प्रत्यक्ष रक्त नमूना जांच आवश्यक।'
        : lang === 'mr'
        ? 'मागील लसीकरणाची नोंद उपलब्ध नाही. पशुवैद्यकीय अधिकाऱ्यांमार्फत रक्त तपासणी आवश्यक.'
        : 'No confirmed vaccination history on record. Diagnostic field sampling by veterinary officer recommended.'
    };
  };

  const divaEval = getDivaEvaluation();

  return (
    <div className="min-h-screen bg-[#FAF7F0] text-slate-900 pb-28">
      {/* 1. PashuRaksha Official Header */}
      <FarmerTabs />

      {/* Main Content Area */}
      <main className="max-w-md mx-auto px-4 py-3 space-y-4">
        {/* Case Receipt Subtitle */}
        <div className="flex items-center justify-between text-xs font-bold text-slate-700 bg-white px-3.5 py-2.5 rounded-xl border border-slate-200 shadow-xs">
          <span>{lang === 'hi' ? 'केस टोकन' : lang === 'mr' ? 'केस टोकन' : 'Case Token'}: <span className="font-mono text-slate-900 font-extrabold">{caseId}</span></span>
          <span className="text-[11px] text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md font-bold">
            {report.district || 'Pune'} Sector
          </span>
        </div>

        {/* Animal Metadata Strip */}
        <div className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs flex items-center justify-between text-xs">
          <div className="space-y-1">
            <div className="text-[11px] text-slate-500 font-medium">
              {lang === 'hi' ? 'दर्ज पशुधन' : lang === 'mr' ? 'नोंदणीकृत पशु' : 'Reported Livestock'}
            </div>
            <div className="font-extrabold text-slate-900 text-sm">
              {getAnimalName()}
            </div>
            {isUntagged ? (
              <div className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-900 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded-md">
                <span>🏷️</span>
                <span>
                  {lang === 'hi'
                    ? 'टैग उपलब्ध नहीं (भ्रमण पर नया टैग लगेगा)'
                    : lang === 'mr'
                    ? 'टॅग उपलब्ध नाही (भेटीत प्रत्यक्ष नवीन टॅगिंग होईल)'
                    : 'Untagged (MVU will tag on visit)'}
                </span>
              </div>
            ) : (
              <div className="text-[11px] font-mono text-cyan-900 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200 font-bold inline-block">
                🏷️ {earTag}
              </div>
            )}
          </div>

          <div className="text-right space-y-1">
            <div className="text-[11px] text-slate-500 font-medium">
              {lang === 'hi' ? 'आयु एवं अवधि' : lang === 'mr' ? 'वय व कालावधी' : 'Age & Onset'}
            </div>
            <div className="text-xs font-bold text-slate-800">
              {ageYears} {lang === 'hi' ? 'वर्ष' : lang === 'mr' ? 'वर्षे' : 'Yrs'} • {daysSinceOnset} {lang === 'hi' ? 'दिन पूर्व' : lang === 'mr' ? 'दिवसांपूर्वी' : 'Days ago'}
            </div>
            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${divaEval.badgeClass}`}>
              {vaccinationStatus === 'yes' ? (lang === 'hi' ? 'टीकाकृत' : lang === 'mr' ? 'लसीकरण झालेले' : 'Vaccinated') : (lang === 'hi' ? 'अलसीकृत' : lang === 'mr' ? 'अलसीकृत' : 'Unvaccinated')}
            </span>
          </div>
        </div>

        {/* Dynamic Evaluated Symptoms Chips */}
        <section className="bg-white rounded-2xl p-3.5 border border-slate-200 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800">
              {lang === 'hi' ? 'आपके द्वारा चुने गए लक्षण' : lang === 'mr' ? 'तुम्ही नोंदवलेली लक्षणे' : 'Evaluated Symptoms'}
            </span>
            <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-bold">
              {symptoms.length} {lang === 'hi' ? 'लक्षण' : lang === 'mr' ? 'लक्षणे' : 'symptoms'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5">
            {symptoms.map((symId) => {
              const symInfo = symptomDict[symId] || { hi: symId, mr: symId, en: symId, icon: '🔍' };
              const label = symInfo[lang] || symInfo.en;
              return (
                <span
                  key={symId}
                  className="inline-flex items-center gap-1 text-xs font-bold bg-[#FAF7F0] border border-amber-300/80 text-slate-900 px-2.5 py-1 rounded-lg shadow-2xs"
                >
                  <span>{symInfo.icon}</span>
                  <span>{label}</span>
                </span>
              );
            })}
          </div>
        </section>

        {/* CARD 1: Preliminary Health Assessment & Dynamic Triage */}
        <section className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3.5">
          <div className="text-xs sm:text-sm font-bold text-slate-800 flex items-center justify-between">
            <span>
              {lang === 'hi' ? 'प्राथमिक स्वास्थ्य मूल्यांकन रिपोर्ट' : lang === 'mr' ? 'प्राथमिक आरोग्य तपासणी अहवाल' : 'Preliminary Health Assessment'}
            </span>
            <span className="text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold border border-emerald-200">
              AI Triage
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            {/* Left: Disease & Urgency Badge */}
            <div className="space-y-2">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                {diseaseInfo.name}
              </h2>

              <span className={`inline-block px-3 py-1 text-[11px] font-bold rounded-full ${
                diseaseInfo.urgency === 'critical'
                  ? 'bg-[#FDE8E8] text-[#9B1C1C]'
                  : 'bg-amber-100 text-amber-800'
              }`}>
                {diseaseInfo.urgency === 'critical'
                  ? (lang === 'hi' ? 'तातडीचे (CRITICAL PRIORITY)' : lang === 'mr' ? 'तातडीचे (CRITICAL PRIORITY)' : 'CRITICAL PRIORITY')
                  : (lang === 'hi' ? 'मध्यम (MODERATE PRIORITY)' : lang === 'mr' ? 'मध्यम (MODERATE PRIORITY)' : 'MODERATE PRIORITY')}
              </span>
            </div>

            {/* Right: Circular Donut Chart */}
            <div className="flex flex-col items-center shrink-0">
              <div className="relative w-16 h-16 flex items-center justify-center">
                <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 64 64">
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    stroke="#F3F4F6"
                    strokeWidth="6"
                    fill="transparent"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r="26"
                    stroke="#F97316"
                    strokeWidth="6"
                    fill="transparent"
                    strokeDasharray={163.36}
                    strokeDashoffset={163.36 * (1 - confidence / 100)}
                    strokeLinecap="round"
                  />
                </svg>
                <span className="absolute text-sm font-extrabold text-slate-900">
                  {confidence}%
                </span>
              </div>
              <span className="text-[10px] text-slate-500 text-center leading-tight mt-1 max-w-[85px]">
                {lang === 'hi' ? 'नैदानिक सटीकता' : lang === 'mr' ? 'तपासणी अचूकता' : 'Clinical Confidence'}
              </span>
            </div>
          </div>

          {/* Dynamic AI Syndromic Rationale Box */}
          <div className="p-3 bg-[#FBF9F5] border border-amber-200/90 rounded-xl space-y-1">
            <div className="text-[11px] font-bold text-amber-950 flex items-center gap-1.5">
              <span>🧠</span>
              <span>{lang === 'hi' ? 'रोग निदान विश्लेषण (AI Rationale):' : lang === 'mr' ? 'रोग निदान विश्लेषण (AI Rationale):' : 'Syndromic Triage Rationale:'}</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed font-medium">
              {rationaleText}
            </p>
          </div>

          {/* Dynamic DIVA Verification Badge Box */}
          <div className="bg-[#F8FAF9] border border-slate-200 rounded-xl p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <span className="w-4 h-4 rounded-full bg-[#15803D] text-white flex items-center justify-center text-[10px]">
                  ✓
                </span>
                <span>
                  {lang === 'hi' ? 'डीवा (DIVA) मानक सत्यापन' : lang === 'mr' ? 'डिव्हा (DIVA) पडताळणी बॅज' : 'Deterministic DIVA Verification'}
                </span>
              </div>
              <span className="text-[10px] text-slate-500 font-medium">
                NADCP Protocol
              </span>
            </div>

            <div className="text-[11px] text-slate-800 leading-tight">
              <span className="text-slate-600 font-medium">
                {lang === 'hi' ? 'डीवा स्थिति' : lang === 'mr' ? 'डिव्हा स्थिती' : 'DIVA Status'}:
              </span>{' '}
              <span className="font-extrabold text-slate-900">
                {divaEval.badgeIcon} {divaEval.statusText}
              </span>
            </div>

            <p className="text-[11px] text-slate-600 leading-relaxed bg-white p-2 rounded-lg border border-slate-100">
              {divaEval.note}
            </p>
          </div>
        </section>

        {/* CARD 2: Immediate Care & Advisory */}
        <section className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
          <div className="text-sm font-bold text-slate-900">
            {lang === 'hi' ? 'तत्काल देखभाल एवं बायोसिक्योरिटी सलाह' : lang === 'mr' ? 'तात्काळ करावयाची काळजी व प्रथमोपचार' : 'Immediate Care & Biosecurity Advisory'}
          </div>

          <ul className="space-y-2 text-xs sm:text-sm text-slate-800 leading-relaxed list-disc list-inside">
            {diseaseInfo.advisories.map((advice, i) => (
              <li key={i} className="pl-1">
                {advice}
              </li>
            ))}
          </ul>

          {/* Button 1: 1962 Pashu Sanjeevani Helpline Button */}
          <a
            href="tel:1962"
            className="w-full bg-[#EEDBC9] hover:bg-[#E2CEBC] text-slate-900 font-bold rounded-2xl py-3 px-4 flex items-center justify-center gap-2.5 transition-colors shadow-xs mt-3 cursor-pointer"
          >
            <div className="w-7 h-7 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
                <path d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2a1 1 0 011.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.24.2 2.45.57 3.57a1 1 0 01-.24 1.02l-2.21 2.2z" />
              </svg>
            </div>
            <div className="text-xs sm:text-sm font-bold leading-tight text-center">
              {lang === 'hi' ? '1962 पशु संजीवनी हेल्पलाइन पर कॉल करें' : lang === 'mr' ? '१९६२ पशु संजीवनी हेल्पलाईन कॉल करा' : 'Call 1962 Pashu Sanjeevani Helpline'}
            </div>
          </a>

          {/* Button 2: Track Case Status in My Reports (Accurate for Pending Cases) */}
          <button
            type="button"
            onClick={() => navigate('/my-reports')}
            className="w-full bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 font-bold rounded-2xl py-3 px-4 text-center text-xs sm:text-sm transition-colors shadow-xs cursor-pointer mt-2 flex items-center justify-center gap-1.5"
          >
            <span>
              {lang === 'hi' ? 'केस स्थिति और मेरी रिपोर्ट देखें →' : lang === 'mr' ? 'माझ्या नोंदी व केस स्थिती पहा →' : 'Track Case Status in My Reports →'}
            </span>
          </button>
        </section>
      </main>
    </div>
  );
}
