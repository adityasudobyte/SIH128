import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import PashuRakshaLogo from '../components/PashuRakshaLogo';

const CONTENT = {
  en: {
    navHome: "Home",
    navHow: "How It Works",
    navFarmers: "For Farmers",
    navVets: "For Vets",
    navTech: "Technology",
    reportBtn: "📋 Report",
    signInBtn: "Sign In →",
    heroTitle1: "Protecting India's ",
    heroTitleHighlight: "Livestock",
    heroTitle2: "One Alert at a Time",
    heroDesc: "PashuRaksha connects farmers, veterinary officers, and diagnostic labs through an AI-powered early warning system — stopping disease outbreaks before they devastate livelihoods.",
    heroReportCta: "📋 Report Sick Animal",
    heroVetCta: "🛡️ Veterinary Portal",
    heroLearnCta: "↓ Learn More",
    stats: [
      { target: 5.4, decimals: 1, suffix: ' Cr+', label: 'Livestock Registered', iconType: 'livestock' },
      { target: 14, decimals: 0, suffix: '', label: 'Active Outbreak Clusters', iconType: 'alert' },
      { target: 742, decimals: 0, suffix: '', label: 'Polyclinics Connected', iconType: 'clinic' },
      { target: 88, decimals: 0, suffix: '%+', label: 'AI Diagnosis Accuracy', iconType: 'ai' },
      { target: 1962, decimals: 0, suffix: '', label: 'Emergency Helpline 24×7', iconType: 'phone' },
    ],
    problemBadge: "⚠️ The Problem",
    problemHeading: "Disease Outbreaks Silently Destroy Farmers' Livelihoods",
    problemP1: "India has over 54 crore livestock animals — cattle, buffalo, goats, and sheep — that are the primary livelihood for millions of rural families. Yet when disease strikes, the average time from first symptom to veterinary intervention is 3–7 days.",
    problemP2: "Lumpy Skin Disease (LSD) killed 1.85 lakh+ cattle in 2022. Foot and Mouth Disease causes annual losses of ₹20,000 crore. The core failure: there is no real-time digital bridge between the farmer who sees a sick animal at dawn and the vet in the block headquarters.",
    problemBridge: "PashuRaksha is that bridge.",
    problemImgTitle: "Communal Village Herds · Rural Pune",
    problemImgSub: "During shared grazing, a single infected animal can expose an entire village herd within 48 hours without rapid isolation.",
    speciesTitle: "Surveillance Coverage Across Key Species",
    speciesList: [
      { name: 'Indigenous Cattle (Gir / Sahiwal)', img: '/animals/cattle.jpg', tag: 'Dairy & Draught' },
      { name: 'Murrah Buffalo', img: '/animals/buffalo.jpg', tag: 'High-Yield Dairy' },
      { name: 'Goats (Sirohi / Barbari)', img: '/animals/goat.jpg', tag: 'Small Ruminants' },
      { name: 'Sheep (Deccani)', img: '/animals/sheep.jpg', tag: 'Wool & Meat' },
    ],
    howBadge: "📋 Rapid Surveillance Response",
    howHeading: "How PashuRaksha Works",
    howSub: "From farm notification to containment in under 4 minutes",
    howSteps: [
      { step: '01', icon: '📸', title: 'Farmer Submits Field Report', detail: 'The farmer opens PashuRaksha on mobile, selects affected animal(s), photographs lesions or abnormal behaviour, and submits with auto-locked GPS coordinates. Alternatively, they call 1962 and speak in their local language.' },
      { step: '02', icon: '🤖', title: 'AI Performs Differential Screening', detail: 'A TFLite vision model runs on-device to analyze the lesion photographs. It classifies likely disease (LSD, FMD, Pseudo-LSD, BQ, etc.) and generates a clinical confidence score — in seconds, before the vet is even dispatched.' },
      { step: '03', icon: '🩺', title: 'Veterinary Officer Triages & Dispatches', detail: 'The district vet sees the case on their command dashboard, reviews the AI report, and confirms or overrides the diagnosis. A digital prescription is issued. If severity is high, a field visit is dispatched.' },
      { step: '04', icon: '🛡️', title: 'Geo-Containment Ring Auto-Deployed', detail: 'On outbreak confirmation, PostGIS automatically draws a 5 km infected zone and 10 km surveillance buffer on the live map. Bulk SMS and IVR alerts are sent to all farmers with livestock in that radius within 4 minutes.' }
    ],
    farmerBadge: "🌾 Farmer Benefits",
    farmerImgBadge: "For Farmers & Paravets",
    farmerImgCaption: "Empowering smallholders with direct veterinary access from their cowshed.",
    farmerHeading: "Simple Tools for Every Farmer — Even With Basic Smartphone",
    farmerFeatures: [
      { icon: '📱', title: 'Mobile-First Reporting', desc: 'Submit disease symptoms with photos and GPS in 60 seconds. Works on basic 4G smartphones with no app install — pure web.' },
      { icon: '🗣️', title: 'Vernacular Audio Support', desc: 'Call 1962 to report in Marathi, Hindi, or Kannada. IVR transcription auto-fills the digital form for you.' },
      { icon: '🔔', title: 'Real-Time SMS Alerts', desc: 'Instant SMS when a containment zone is declared near your herd — movement advisories, vaccination camps, and quarantine updates.' },
      { icon: '💊', title: 'Digital Prescription Records', desc: 'All vet prescriptions issued through PashuRaksha are stored digitally — retrieve anytime for insurance or loan applications.' },
    ],
    farmerCta: "📋 Report Sick Animal Now →",
    vetBadge: "🩺 Veterinary Officers",
    vetImgBadge: "For Veterinary Officers",
    vetImgCaption: "Clinical diagnosis backed by AI lesion detection & automated quarantine rings.",
    vetHeading: "Command Dashboard for Instant Outbreak Response",
    vetFeatures: [
      { icon: '🩺', title: 'Triage Command Dashboard', desc: 'All incoming farmer reports ranked by AI severity score. See geo-clustered cases on a live map before you even leave the dispensary.' },
      { icon: '🔬', title: 'Differential Diagnosis Engine', desc: 'Computer vision analysis of lesion photos — LSD vs. FMD vs. Pseudo-LSD with confidence intervals. Reduces misdiagnosis rate.' },
      { icon: '🗺️', title: 'GIS Containment Ring', desc: 'One-click deployment of 5 km infected zone and 10 km surveillance buffer via PostGIS. Movement restrictions broadcast to all registered herds.' },
      { icon: '📊', title: 'Herd Lookup & Case History', desc: 'Full epizootic history of any registered herd — past diseases, vaccinations, mortality events — searchable by farmer name, ear-tag, or GPS.' },
    ],
    vetCta: "🛡️ Access Vet Command Portal →",
    techBadge: "⚙️ Technology Stack",
    techHeading: "Built on Proven, Open Technology",
    techSub: "Enterprise-grade architecture designed for India's rural connectivity conditions",
    techPillars: [
      { icon: '🧠', title: 'AI / ML Core', items: ['TFLite vision model — on-device lesion analysis', 'Clinical random forest for lab-confirmed cases', 'Aarogya Pashudhan syndrome scoring API'] },
      { icon: '🗺️', title: 'PostGIS Spatial Engine', items: ['Containment ring auto-generation', 'Buffer zone herd enumeration', 'OpenStreetMap vector tile overlay'] },
      { icon: '📡', title: 'Real-Time Alerting', items: ['Bulk SMS via IVR gateway (1962)', 'Push notifications via PWA', 'WhatsApp alert integration (pilot)'] },
      { icon: '🔐', title: 'Security & Privacy', items: ['JWT + OTP auth (no stored passwords)', 'HTTPS / TLS 1.3 end-to-end', 'Role-based access: farmer vs. vet vs. admin'] },
    ],
    cardsHeading: "Get Started Now",
    cardsSub: "Select your role and access the right portal instantly",
    cards: [
      { to: '/report', icon: '🐄', color: 'emerald', title: 'Report Sick Animal', desc: 'For farmers & paravets — submit symptoms with GPS and photos', cta: 'Report Now →' },
      { to: '/login?role=vet', icon: '🩺', color: 'blue', title: 'Veterinary Command', desc: 'For registered vets — case triage, GIS maps, prescriptions', cta: 'Access Portal →' },
      { to: '/map', icon: '🗺️', color: 'amber', title: 'Live Outbreak Map', desc: '5 km & 10 km containment zones, cluster heatmaps, live alerts', cta: 'Open Map →' },
      { to: '/outbreaks', icon: '🔬', color: 'purple', title: 'Diagnostic Lab Directory', desc: 'Find nearest accredited diagnostic lab by district or taluka', cta: 'Find Labs →' },
    ],
    ctaHeading: "Ready to protect your herd?",
    ctaSub: "Join veterinary officers and farmers across Pune district already using PashuRaksha for real-time livestock disease surveillance. Free to use. Secure. Offline-capable.",
    ctaSignIn: "Sign In to PashuRaksha →",
    ctaReport: "📋 Report Sick Animal",
  },
  hi: {
    navHome: "होम",
    navHow: "प्रक्रिया",
    navFarmers: "किसानों के लिए",
    navVets: "पशु चिकित्सकों के लिए",
    navTech: "तकनीक",
    reportBtn: "📋 रिपोर्ट करें",
    signInBtn: "लॉगिन →",
    heroTitle1: "भारत के ",
    heroTitleHighlight: "पशुधन",
    heroTitle2: " की सुरक्षा, हर अलर्ट के साथ",
    heroDesc: "पशुरक्षा किसानों, पशु चिकित्सा अधिकारियों और निदान प्रयोगशालाओं को AI-संचालित त्वरित चेतावनी प्रणाली से जोड़ता है — जिससे बीमारी का प्रकोप फैलने से पहले रोका जा सके।",
    heroReportCta: "📋 बीमार पशु की सूचना दें",
    heroVetCta: "🛡️ पशु चिकित्सक पोर्टल",
    heroLearnCta: "↓ अधिक जानें",
    stats: [
      { target: 5.4, decimals: 1, suffix: ' करोड़+', label: 'पंजीकृत पशुधन', iconType: 'livestock' },
      { target: 14, decimals: 0, suffix: '', label: 'सक्रिय प्रकोप क्लस्टर', iconType: 'alert' },
      { target: 742, decimals: 0, suffix: '', label: 'संबद्ध पॉलीक्लिनिक', iconType: 'clinic' },
      { target: 88, decimals: 0, suffix: '%+', label: 'एआई निदान सटीकता', iconType: 'ai' },
      { target: 1962, decimals: 0, suffix: '', label: 'आपातकालीन हेल्पलाइन 24×7', iconType: 'phone' },
    ],
    problemBadge: "⚠️ समस्या",
    problemHeading: "रोगों के प्रकोप से किसानों की आजीविका पर भारी संकट",
    problemP1: "भारत में 54 करोड़ से अधिक पशुधन हैं जो ग्रामीण परिवारों की आजीविका की रीढ़ हैं। लेकिन जब कोई बीमारी फैलती है, तो पहले लक्षण से पशु चिकित्सक के पहुंचने में 3 से 7 दिन लग जाते हैं।",
    problemP2: "लंपी स्किन डिजीज (LSD) और खुरपका-मुंहपका (FMD) जैसी बीमारियों से हर वर्ष हजारों करोड़ रुपये का नुकसान होता है। मुख्य कारण: सुबह बीमार पशु को देखने वाले किसान और ब्लॉक मुख्यालय में बैठे डॉक्टर के बीच कोई तात्कालिक डिजिटल संपर्क नहीं था।",
    problemBridge: "पशुरक्षा यही डिजिटल सेतु है।",
    problemImgTitle: "सामुदायिक ग्रामीण पशुधन · पुणे",
    problemImgSub: "साझा चराई के दौरान, एक भी संक्रमित पशु 48 घंटों के भीतर पूरे गांव के झुंड में संक्रमण फैला सकता है।",
    speciesTitle: "प्रमुख पशु प्रजातियों की निगरानी",
    speciesList: [
      { name: 'देशी गाय (गीर / साहीवाल)', img: '/animals/cattle.jpg', tag: 'दुग्ध एवं कृषि' },
      { name: 'मुर्राह भैंस', img: '/animals/buffalo.jpg', tag: 'उच्च दुग्ध उत्पादन' },
      { name: 'बकरी (सिरोही / बरबरी)', img: '/animals/goat.jpg', tag: 'लघु जुगाली' },
      { name: 'भेड़ (दक्खनी)', img: '/animals/sheep.jpg', tag: 'ऊन एवं मांस' },
    ],
    howBadge: "📋 त्वरित निगरानी प्रक्रिया",
    howHeading: "पशुरक्षा कैसे काम करता है",
    howSub: "खेत से लेकर नियंत्रण क्षेत्र तक मात्र 4 मिनट में",
    howSteps: [
      { step: '01', icon: '📸', title: 'किसान रिपोर्ट दर्ज करता है', detail: 'किसान मोबाइल पर लक्षण चुनता है, फोटो खींचता है और जीपीएस के साथ रिपोर्ट सबमिट करता है। या फिर 1962 पर कॉल करके अपनी भाषा में बताता है।' },
      { step: '02', icon: '🤖', title: 'AI द्वारा प्राथमिक स्क्रीनिंग', detail: 'ऑन-डिवाइस AI मॉडल घावों के फोटो का विश्लेषण कर संभावित बीमारी का आकलन करता है और कॉन्फिडेंस स्कोर तैयार करता है।' },
      { step: '03', icon: '🩺', title: 'पशु चिकित्सक सत्यापन व दवा', detail: 'ब्लॉक पशु चिकित्सक डैशबोर्ड पर केस देखकर निदान की पुष्टि करते हैं, डिजिटल पर्ची जारी करते हैं और आवश्यकतानुसार टीम भेजते हैं।' },
      { step: '04', icon: '🛡️', title: 'स्वतः कंटेनमेंट ज़ोन निर्माण', detail: 'प्रकोप की पुष्टि होते ही PostGIS द्वारा 5 किमी संक्रमित क्षेत्र व 10 किमी निगरानी बफर बनाकर क्षेत्र के सभी किसानों को तुरंत एसएमएस भेजा जाता है।' }
    ],
    farmerBadge: "🌾 किसान हितैषी सुविधाएं",
    farmerImgBadge: "किसानों और पशुपालकों के लिए",
    farmerImgCaption: "सीधे अपनी गोशाला से पशु चिकित्सक से संपर्क करने की शक्ति।",
    farmerHeading: "हर किसान के लिए आसान — साधारण स्मार्टफोन पर भी कार्यरत",
    farmerFeatures: [
      { icon: '📱', title: 'मोबाइल-फ्रेंडली रिपोर्टिंग', desc: 'मात्र 60 सेकंड में फोटो व जीपीएस के साथ रिपोर्ट दर्ज करें। किसी ऐप को इंस्टॉल किए बिना सीधे वेब पर काम करता है।' },
      { icon: '🗣️', title: 'स्थानीय भाषा समर्थन', desc: 'मराठी, हिंदी या कन्नड़ में 1962 पर कॉल करें। वॉइस सिस्टम स्वतः आपका फॉर्म भर देगा।' },
      { icon: '🔔', title: 'तुरंत एसएमएस अलर्ट', desc: 'निकटवर्ती क्षेत्र में संक्रमण घोषित होने पर तत्काल एसएमएस और सुरक्षा सलाह प्राप्त करें।' },
      { icon: '💊', title: 'डिजिटल पर्ची और रिकॉर्ड', desc: 'डॉक्टर द्वारा जारी सभी पर्चियां सुरक्षित रहती हैं, जो बीमा और ऋण के लिए उपयोगी हैं।' },
    ],
    farmerCta: "📋 बीमार पशु की सूचना दर्ज करें →",
    vetBadge: "🩺 पशु चिकित्सा अधिकारी",
    vetImgBadge: "पशु चिकित्सकों के लिए",
    vetImgCaption: "AI लक्षण पहचान और स्वचालित क्वारंटाइन ज़ोन समर्थित नैदानिक सेवा।",
    vetHeading: "त्वरित प्रकोप रोकथाम हेतु कमांड डैशबोर्ड",
    vetFeatures: [
      { icon: '🩺', title: 'ट्राइएज कमांड डैशबोर्ड', desc: 'आने वाली सभी रिपोर्ट AI गंभीरता स्कोर के आधार पर सूचीबद्ध। डिस्पेंसरी से निकलने से पहले नक्शे पर क्लस्टर देखें।' },
      { icon: '🔬', title: 'विभेदी निदान इंजन', desc: 'घावों की फोटो का कंप्यूटर विजन विश्लेषण — एलएसडी, एफएमडी आदि में सटीक अंतर।' },
      { icon: '🗺️', title: 'जीआईएस कंटेनमेंट रिंग', desc: 'एक क्लिक में 5 किमी व 10 किमी का सुरक्षा घेरा तैयार, सभी पंजीकृत किसानों को अलर्ट प्रेषित।' },
      { icon: '📊', title: 'पशुधन केस इतिहास', desc: 'किसान के नाम, टैग या जीपीएस से पूरे झुंड का पिछला टीकाकरण व बीमारी रिकॉर्ड खोजें।' },
    ],
    vetCta: "🛡️ पशु चिकित्सक पोर्टल खोलें →",
    techBadge: "⚙️ प्रौद्योगिकी आधार",
    techHeading: "खुली और विश्वसनीय तकनीक पर आधारित",
    techSub: "ग्रामीण इंटरनेट परिस्थितियों के अनुकूल तैयार किया गया मजबूत ढांचा",
    techPillars: [
      { icon: '🧠', title: 'AI / ML कोर', items: ['TFLite विजन मॉडल — ऑन-डिवाइस विश्लेषण', 'क्लिनिकल रैंडम फॉरेस्ट मॉडल', 'आरोग्य पशुधन सिंड्रोमिक स्कोरिंग API'] },
      { icon: '🗺️', title: 'PostGIS स्थानिक इंजन', items: ['कंटेनमेंट रिंग स्वतः निर्माण', 'बफर जोन पशु गणना', 'OpenStreetMap वेक्टर टाइल'] },
      { icon: '📡', title: 'रीयल-टाइम अलर्ट सिस्टम', items: ['1962 गेटवे के माध्यम से बल्क एसएमएस', 'PWA पुश नोटिफिकेशन', 'व्हाट्सएप अलर्ट पायलट'] },
      { icon: '🔐', title: 'सुरक्षा एवं गोपनीयता', items: ['ओटीपी आधारित सुरक्षित लॉगिन', 'HTTPS / TLS 1.3 एन्क्रिप्शन', 'रोल-आधारित अधिकार (किसान/डॉक्टर)'] },
    ],
    cardsHeading: "अभी शुरुआत करें",
    cardsSub: "अपनी भूमिका चुनें और सीधे पोर्टल पर जाएं",
    cards: [
      { to: '/report', icon: '🐄', color: 'emerald', title: 'बीमार पशु की सूचना दें', desc: 'किसानों के लिए — लक्षण, जीपीएस और फोटो दर्ज करें', cta: 'रिपोर्ट करें →' },
      { to: '/login?role=vet', icon: '🩺', color: 'blue', title: 'पशु चिकित्सक कमांड', desc: 'पंजीकृत डॉक्टरों के लिए — केस ट्राइएज, नक्शे, पर्चियां', cta: 'पोर्टल खोलें →' },
      { to: '/map', icon: '🗺️', color: 'amber', title: 'लाइव प्रकोप नक्शा', desc: '5 किमी व 10 किमी कंटेनमेंट जोन और लाइव अलर्ट', cta: 'नक्शा देखें →' },
      { to: '/outbreaks', icon: '🔬', color: 'purple', title: 'प्रयोगशाला निर्देशिका', desc: 'जिले और तालुका अनुसार निकटतम मान्यता प्राप्त लैब खोजें', cta: 'लैब देखें →' },
    ],
    ctaHeading: "क्या आप अपने पशुओं की सुरक्षा के लिए तैयार हैं?",
    ctaSub: "पुणे जिले के सैकड़ों पशुपालक और पशु चिकित्सक रीयल-टाइम निगरानी के लिए पशुरक्षा से जुड़ चुके हैं। पूर्णतः निःशुल्क, सुरक्षित और ऑफलाइन सक्षम।",
    ctaSignIn: "पशुरक्षा में लॉगिन करें →",
    ctaReport: "📋 बीमार पशु की सूचना दें",
  },
  mr: {
    navHome: "मुख्यपृष्ठ",
    navHow: "प्रक्रिया",
    navFarmers: "शेतकऱ्यांसाठी",
    navVets: "पशुवैद्यांसाठी",
    navTech: "तंत्रज्ञान",
    reportBtn: "📋 नोंदणी करा",
    signInBtn: "लॉगिन करा →",
    heroTitle1: "भारतातील ",
    heroTitleHighlight: "पशुधनाचे रक्षण",
    heroTitle2: ", प्रत्येक अलर्टसह तत्पर",
    heroDesc: "पशुरक्षा शेतकरी, पशुवैद्यकीय अधिकारी आणि निदान प्रयोगशाळांना AI आधारित तात्काळ पूर्वसूचना प्रणालीद्वारे जोडते — आजारांचा प्रादुर्भाव रोखून शेतकऱ्यांचे नुकसान टाळते.",
    heroReportCta: "📋 आजारी जनावराची नोंद करा",
    heroVetCta: "🛡️ पशुवैद्यकीय पोर्टल",
    heroLearnCta: "↓ अधिक माहिती",
    stats: [
      { target: 5.4, decimals: 1, suffix: ' कोटी+', label: 'नोंदणीकृत पशुधन', iconType: 'livestock' },
      { target: 14, decimals: 0, suffix: '', label: 'सक्रिय उद्रेक क्षेत्रे', iconType: 'alert' },
      { target: 742, decimals: 0, suffix: '', label: 'जोडलेली पॉलीक्लिनिक्स', iconType: 'clinic' },
      { target: 88, decimals: 0, suffix: '%+', label: 'AI निदान अचूकता', iconType: 'ai' },
      { target: 1962, decimals: 0, suffix: '', label: 'तातडीची हेल्पलाइन २४×७', iconType: 'phone' },
    ],
    problemBadge: "⚠️ समस्या",
    problemHeading: "आजारांचे उद्रेक शेतकऱ्यांच्या उपजीविकेवर थेट घाला घालतात",
    problemP1: "भारतात ५४ कोटींपेक्षा जास्त पशुधन असून ते ग्रामीण कुटुंबांचा मुख्य आधार आहे. परंतु जेव्हा आजार पसरतो, तेव्हा पहिल्या लक्षणापासून पशुवैद्यकीय मदत मिळण्यास सरासरी ३ ते ७ दिवस लागतात.",
    problemP2: "लम्पी स्किन (LSD) आणि लाळ-खुरकूत (FMD) मुळे दरवर्षी हजारो कोटी रुपयांचे नुकसान होते. मुख्य कारण: सकाळी आजारी जनावर पाहणारा शेतकरी आणि मुख्यालयातील पशुवैद्य यांच्यात तात्काळ संवाद यंत्रणा नव्हती.",
    problemBridge: "पशुरक्षा हाच तो डिजिटल दुवा आहे.",
    problemImgTitle: "सामुदायिक ग्रामीण पशुधन · पुणे",
    problemImgSub: "एकत्रित चराई दरम्यान, एकही बाधित जनावर ४८ तासांत संपूर्ण गावच्या कळपाला संसर्गित करू शकते.",
    speciesTitle: "प्रमुख पशु प्रजातींची व्यापक पाळत",
    speciesList: [
      { name: 'गायी (गीर / खिल्लार / साहिवाल)', img: '/animals/cattle.jpg', tag: 'दुग्ध व शेतीकाम' },
      { name: 'पंढरपुरी व जाफराबादी म्हैस', img: '/animals/buffalo.jpg', tag: 'उच्च दुग्धोत्पादन' },
      { name: 'शेळ्या (उस्मानाबादी / संगमनेरी)', img: '/animals/goat.jpg', tag: 'लहान रवंथ' },
      { name: 'मेंढ्या (दख्खनी / माडग्याळ)', img: '/animals/sheep.jpg', tag: 'लोकर व मांस' },
    ],
    howBadge: "📋 जलद पाळत व नियंत्रण प्रक्रिया",
    howHeading: "पशुरक्षा कशी कार्य करते",
    howSub: "गोठ्यापासून ते नियंत्रण क्षेत्रापर्यंत अवघ्या ४ मिनिटांत",
    howSteps: [
      { step: '०१', icon: '📸', title: 'शेतकरी नोंदणी करतो', detail: 'शेतकरी मोबाईलवर लक्षणे निवडतो, व्रणांचा फोटो काढतो आणि जीपीएससह नोंदवतो. किंवा १९६२ वर कॉल करून मराठीत माहिती देतो.' },
      { step: '०२', icon: '🤖', title: 'AI द्वारे तात्काळ तपासणी', detail: 'मोबाईलमधील AI मॉडेल फोटोचे विश्लेषण करून संभाव्य आजार (लम्पी, लाळखुरकूत इ.) ओळखते आणि खात्री निर्देशांक देते.' },
      { step: '०३', icon: '🩺', title: 'पशुवैद्यकीय अधिकाऱ्यांची कारवाई', detail: 'पशुवैद्य डॅशबोर्डवर केस पाहून निदान निश्चित करतात, डिजिटल औषधोपचार चिठ्ठी देतात व गरज पडल्यास पथक पाठवतात.' },
      { step: '०४', icon: '🛡️', title: 'कंटेनमेंट रिंग स्वतः तयार', detail: 'उद्रेकाची खात्री होताच PostGIS द्वारे ५ किमी बाधित व १० किमी पाळत क्षेत्र आखून सर्व शेतकऱ्यांना तत्काळ SMS पाठवले जातात.' }
    ],
    farmerBadge: "🌾 शेतकरी फायदे",
    farmerImgBadge: "शेतकरी व पशुपालकांसाठी",
    farmerImgCaption: "थेट आपल्या गोठ्यातून पशुवैद्यकीय सहाय्य मिळवण्याची सुविधा.",
    farmerHeading: "प्रत्येक शेतकऱ्यासाठी सुलभ — साध्या स्मार्टफोनवरही कार्यरत",
    farmerFeatures: [
      { icon: '📱', title: 'मोबाईलद्वारे तात्काळ नोंद', desc: 'अवघ्या ६० सेकंदात फोटो व जीपीएससह लक्षणे नोंदवा. कोणतेही ॲप डाउनलोड न करता थेट इंटरनेटवर चालते.' },
      { icon: '🗣️', title: 'मराठी व्हॉइस सपोर्ट', desc: '१९६२ वर कॉल करून मराठीत बोला. IVR यंत्रणा स्वतः तुमच्यासाठी अर्ज भरून घेते.' },
      { icon: '🔔', title: 'तातडीचे SMS संदेश', desc: 'जवळपासच्या भागात उद्रेक जाहीर झाल्यास तात्काळ खबरदारीचे संदेश आणि लसीकरण शिबिरांची माहिती मिळवा.' },
      { icon: '💊', title: 'डिजिटल औषध चिठ्ठ्या', desc: 'पशुरक्षा द्वारे मिळालेली प्रत्येक डॉक्टरी चिठ्ठी सुरक्षित राहते — विमा व कर्जासाठी केव्हाही वापरा.' },
    ],
    farmerCta: "📋 आजारी जनावराची नोंदणी करा →",
    vetBadge: "🩺 पशुवैद्यकीय अधिकारी",
    vetImgBadge: "पशुवैद्यकीय अधिकाऱ्यांसाठी",
    vetImgCaption: "AI लक्षण तपासणी व स्वयंचलित कंटेनमेंट क्षेत्राचे पाठबळ.",
    vetHeading: "तातडीच्या उद्रेक नियंत्रणासाठी कमांड डॅशबोर्ड",
    vetFeatures: [
      { icon: '🩺', title: 'ट्राइएज कमांड डॅशबोर्ड', desc: 'सर्व केसेस AI गांभीर्य स्कोअरनुसार क्रमवारी लावलेल्या. दवाखान्यातून निघण्यापूर्वीच नकाशावर क्लस्टर पाहा.' },
      { icon: '🔬', title: 'विभेदक निदान इंजिन', desc: 'फोटोचे कॉम्प्युटर व्हिजन विश्लेषण — लम्पी, लाळखुरकूत मधील फरक अचूक ओळखून चुकीचे निदान टाळते.' },
      { icon: '🗺️', title: 'GIS कंटेनमेंट रिंग', desc: 'एका क्लीकवर ५ किमी व १० किमीचे रिंग तयार, सर्व नोंदणीकृत कळपांना तातडीने सूचना प्रसारित.' },
      { icon: '📊', title: 'कळप इतिहास व माहिती', desc: 'शेतकऱ्याचे नाव, कानातील टॅग किंवा जीपीएसद्वारे मागील सर्व आजार व लसीकरणाचा इतिहास शोधा.' },
    ],
    vetCta: "🛡️ पशुवैद्यकीय पोर्टल उघडा →",
    techBadge: "⚙️ तंत्रज्ञान पाया",
    techHeading: "विश्वासार्ह, मुक्त तंत्रज्ञानावर आधारित",
    techSub: "ग्रामीण भागातील मर्यादित इंटरनेटसाठी खास डिझाइन केलेले मजबूत आर्किटेक्चर",
    techPillars: [
      { icon: '🧠', title: 'AI / ML कोअर', items: ['TFLite व्हिजन मॉडेल — ऑन-डिवाइस विश्लेषण', 'क्लिनिकल रँडम फॉरेस्ट मॉडेल', 'आरोग्य पशुधन सिंड्रोमिक स्कोअरिंग API'] },
      { icon: '🗺️', title: 'PostGIS भू-स्थानिक इंजिन', items: ['कंटेनमेंट रिंग स्वयंचलित निर्मिती', 'बफर झोन कळप गणना', 'OpenStreetMap व्हेक्टर टाइल'] },
      { icon: '📡', title: 'रिअल-टाइम अलर्ट यंत्रणा', items: ['१९६२ गेटवेद्वारे बल्क SMS', 'PWA पुश नोटिफिकेशन्स', 'व्हॉट्सॲप अलर्ट पायलट'] },
      { icon: '🔐', title: 'सुरक्षा व गोपनीयता', items: ['OTP आधारित सुरक्षित लॉगिन', 'HTTPS / TLS 1.3 एन्क्रिप्शन', 'भूमिका-आधारित अधिकार (शेतकरी/पशुवैद्य)'] },
    ],
    cardsHeading: "आत्ताच सुरुवात करा",
    cardsSub: "आपली भूमिका निवडा आणि थेट पोर्टलवर जा",
    cards: [
      { to: '/report', icon: '🐄', color: 'emerald', title: 'आजारी जनावराची नोंद करा', desc: 'शेतकऱ्यांसाठी — लक्षणे, जीपीएस व फोटो नोंदवा', cta: 'नोंद करा →' },
      { to: '/login?role=vet', icon: '🩺', color: 'blue', title: 'पशुवैद्यकीय कमांड', desc: 'नोंदणीकृत पशुवैद्यांसाठी — केसेस, नकाशे व चिठ्ठ्या', cta: 'पोर्टल उघडा →' },
      { to: '/map', icon: '🗺️', color: 'amber', title: 'थेट उद्रेक नकाशा', desc: '५ व १० किमी कंटेनमेंट झोन आणि थेट अलर्ट्स', cta: 'नकाशा पाहा →' },
      { to: '/outbreaks', icon: '🔬', color: 'purple', title: 'रोगनिदान प्रयोगशाळा सूची', desc: 'जिल्हा व तालुकानिहाय जवळची मान्यताप्राप्त लॅब शोधा', cta: 'लॅब शोधा →' },
    ],
    ctaHeading: "आपल्या गोधनाचे रक्षण करण्यास सज्ज आहात?",
    ctaSub: "पुणे जिल्ह्यातील शेकडो शेतकरी व पशुवैद्यकीय अधिकारी रीयल-टाइम पाळतीसाठी पशुरक्षा वापरत आहेत. पूर्णपणे मोफत, सुरक्षित व ऑफलाइन चालणारे.",
    ctaSignIn: "पशुरक्षामध्ये लॉगिन करा →",
    ctaReport: "📋 आजारी जनावराची नोंद करा",
  }
};

function StatIcon({ type, className = "w-5 h-5" }) {
  switch (type) {
    case 'livestock':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'alert':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      );
    case 'clinic':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 21h18" />
          <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16" />
          <path d="M12 7v6" />
          <path d="M9 10h6" />
        </svg>
      );
    case 'ai':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="16" height="16" x="4" y="4" rx="2" />
          <path d="M9 9h6v6H9z" />
          <path d="M9 1v3" />
          <path d="M15 1v3" />
          <path d="M9 20v3" />
          <path d="M15 20v3" />
          <path d="M20 9h3" />
          <path d="M20 14h3" />
          <path d="M1 9h3" />
          <path d="M1 14h3" />
        </svg>
      );
    case 'phone':
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
      );
    default:
      return null;
  }
}

function AnimatedCounter({ target, decimals = 0, suffix = '', isDevanagari = false }) {
  const [val, setVal] = useState(0);
  const ref = React.useRef(null);
  const [started, setStarted] = useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      setStarted(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0] && entries[0].isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1 }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    if (!started) return;

    let startTimestamp = null;
    const duration = 1800;
    let animationFrame;

    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      // easeOutExpo
      const ease = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
      setVal(ease * target);

      if (progress < 1) {
        animationFrame = requestAnimationFrame(step);
      } else {
        setVal(target);
      }
    };

    animationFrame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animationFrame);
  }, [started, target]);

  const formatted = decimals > 0 ? val.toFixed(decimals) : Math.round(val).toString();

  if (isDevanagari) {
    const devDigits = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
    const converted = formatted.replace(/\d/g, d => devDigits[d]);
    return <span ref={ref}>{converted}{suffix}</span>;
  }

  return <span ref={ref}>{formatted}{suffix}</span>;
}

export default function LandingPage() {
  const { isAuthenticated, isVet } = useAuth();
  const { lang, changeLanguage } = useLanguage();
  const [activeStep, setActiveStep] = useState(0);

  const t = CONTENT[lang] || CONTENT.en;

  return (
    <div className="w-full bg-[#F8FAFC] text-slate-800 antialiased">

      {/* ── TOPBAR (ZERO OVERLAPPING LAYOUT) ── */}
      <header className="w-full bg-[#0A4D27] text-white shadow-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between py-2.5 sm:py-3">
          
          {/* Brand Logo & Name */}
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3 shrink-0 group">
            <PashuRakshaLogo className="w-7 h-7 sm:w-8 sm:h-8 shrink-0 transition-transform group-hover:scale-105" />
            <div>
              <div className="text-sm sm:text-base font-black tracking-tight leading-tight">PashuRaksha</div>
              <div className="text-[10px] text-white/65 hidden md:block">Livestock Health Surveillance Network</div>
            </div>
          </Link>

          {/* Nav links (hidden on smaller screens to guarantee zero overlap) */}
          <nav className="hidden xl:flex items-center space-x-6 text-xs font-semibold text-white/90 shrink-0">
            <Link to="/" className="text-white font-bold border-b-2 border-amber-400 pb-0.5">{t.navHome}</Link>
            <a href="#how-it-works" className="hover:text-amber-200 transition">{t.navHow}</a>
            <a href="#for-farmers" className="hover:text-amber-200 transition">{t.navFarmers}</a>
            <a href="#for-vets" className="hover:text-amber-200 transition">{t.navVets}</a>
            <a href="#technology" className="hover:text-amber-200 transition">{t.navTech}</a>
            <a href="tel:1962" className="text-rose-300 hover:text-rose-200 font-bold">📞 1962</a>
          </nav>

          {/* Right side: Language Switcher + CTA Buttons */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            
            {/* Clean Segmented Language Switcher Pill */}
            <div className="flex items-center bg-black/25 border border-white/25 rounded-lg p-0.5 text-xs font-bold shrink-0">
              {[
                { code: 'en', label: 'EN' },
                { code: 'hi', label: 'हि' },
                { code: 'mr', label: 'म' },
              ].map(({ code, label }) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => changeLanguage(code)}
                  className={`px-2 py-1 rounded transition-all cursor-pointer text-[11px] ${
                    lang === code
                      ? 'bg-amber-400 text-slate-900 shadow-xs font-black'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                  title={code === 'en' ? 'English' : code === 'hi' ? 'हिंदी' : 'मराठी'}
                >
                  {label}
                </button>
              ))}
            </div>

            <Link
              to="/report"
              className="hidden sm:inline-flex text-xs font-bold px-3 py-1.5 rounded-md bg-amber-400/20 hover:bg-amber-400/35 border border-amber-400/40 text-amber-200 transition shrink-0"
            >
              {t.reportBtn}
            </Link>
            <Link
              to="/login"
              className="text-xs font-bold px-3 py-1.5 rounded-md bg-white/12 hover:bg-white/22 border border-white/25 transition shrink-0 whitespace-nowrap"
            >
              {t.signInBtn}
            </Link>
          </div>
        </div>
      </header>

      {/* ── HERO ── */}
      <section
        className="w-full relative flex items-center bg-cover bg-center"
        style={{ backgroundImage: "url('/images/cattle_herd.jpg')", minHeight: '540px' }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-black/85 via-black/60 to-black/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-32">
          <div className="max-w-3xl space-y-7">
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold text-white leading-[1.15] drop-shadow-lg tracking-tight">
              {t.heroTitle1}<span className="text-amber-300">{t.heroTitleHighlight}</span>,<br />
              {t.heroTitle2}
            </h1>
            <p className="text-base sm:text-lg text-white/90 leading-relaxed max-w-2xl pt-2">
              {t.heroDesc}
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/report" className="px-6 py-3 bg-[#0A4D27] hover:bg-[#083D1F] text-white font-bold rounded-lg shadow-lg transition flex items-center gap-2 text-sm">
                {t.heroReportCta}
              </Link>
              <Link to={isAuthenticated && isVet ? '/dashboard' : '/login?role=vet'} className="px-6 py-3 bg-white/15 hover:bg-white/25 border border-white/30 text-white font-bold rounded-lg backdrop-blur-sm transition flex items-center gap-2 text-sm">
                {t.heroVetCta}
              </Link>
              <a href="#how-it-works" className="px-6 py-3 bg-transparent hover:bg-white/10 border border-white/20 text-white/80 hover:text-white font-medium rounded-lg transition flex items-center gap-2 text-sm">
                {t.heroLearnCta}
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ── IMPACT STATS (NATIONAL LIVESTOCK HEALTH SURVEILLANCE METRICS) ── */}
      <section className="w-full bg-[#07381D] text-white border-y border-emerald-600/30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-8">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-y-6 md:divide-x divide-white/10 text-center items-center">
            {t.stats.map(({ target, decimals, suffix, label, iconType }) => (
              <div key={label} className="px-3 sm:px-4 py-2 sm:py-0 flex flex-col items-center justify-center space-y-1.5">
                <div className="text-amber-400 opacity-90 mb-0.5">
                  <StatIcon type={iconType} className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-amber-300 tabular-nums font-['Outfit',sans-serif]">
                  <AnimatedCounter
                    target={target}
                    decimals={decimals}
                    suffix={suffix}
                    isDevanagari={lang === 'mr'}
                  />
                </div>
                <div className="text-[11px] sm:text-xs text-white/85 font-medium tracking-wide uppercase max-w-[170px] leading-tight font-['Plus_Jakarta_Sans',sans-serif]">
                  {label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── PROBLEM STATEMENT ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-5">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-rose-700 bg-rose-50 border border-rose-200 px-3 py-1 rounded-full">
              {t.problemBadge}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
              {t.problemHeading}
            </h2>
            <div className="space-y-3 text-sm text-slate-600 leading-relaxed">
              <p>{t.problemP1}</p>
              <p>{t.problemP2}</p>
              <p className="font-semibold text-slate-800">{t.problemBridge}</p>
            </div>
          </div>

          {/* Image: Village herd at risk */}
          <div className="relative rounded-2xl overflow-hidden shadow-xl min-h-[340px]">
            <img
              src="/images/village_herd.jpg"
              alt="Rural Indian cattle herd moving through village"
              className="w-full h-full object-cover absolute inset-0"
              style={{ minHeight: '340px' }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4">
              <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-3 text-white">
                <div className="text-xs font-bold">{t.problemImgTitle}</div>
                <div className="text-[10px] text-white/80 mt-0.5">{t.problemImgSub}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── SPECIES COVERAGE STRIP ── */}
      <section className="w-full bg-white border-y border-slate-200 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-6">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-widest">{t.speciesTitle}</span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {t.speciesList.map(item => (
              <div key={item.name} className="relative rounded-xl overflow-hidden border border-slate-200 shadow-sm group">
                <img src={item.img} alt={item.name} className="w-full h-40 object-cover group-hover:scale-105 transition-transform duration-300" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <div className="text-xs font-bold leading-tight">{item.name}</div>
                  <div className="text-[10px] text-amber-300">{item.tag}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section id="how-it-works" className="w-full bg-slate-100 border-b border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#0A4D27] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full mb-3">
              {t.howBadge}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900">{t.howHeading}</h2>
            <p className="text-sm text-slate-500 mt-2">{t.howSub}</p>
          </div>

          {/* Step tabs */}
          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {t.howSteps.map((s, i) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveStep(i)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition border cursor-pointer ${
                  activeStep === i
                    ? 'bg-[#0A4D27] text-white border-transparent shadow-md'
                    : 'bg-white text-slate-600 border-slate-200 hover:border-[#0A4D27] hover:text-[#0A4D27]'
                }`}
              >
                {s.step} · {s.title}
              </button>
            ))}
          </div>

          {/* Active step detail */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 max-w-3xl mx-auto text-center space-y-4">
            <div className="text-5xl">{t.howSteps[activeStep]?.icon}</div>
            <div className="text-xs font-black text-amber-600 uppercase tracking-widest">Step {t.howSteps[activeStep]?.step}</div>
            <h3 className="text-xl font-black text-slate-900">{t.howSteps[activeStep]?.title}</h3>
            <p className="text-sm text-slate-600 leading-relaxed">{t.howSteps[activeStep]?.detail}</p>
          </div>

          {/* Timeline connector on desktop */}
          <div className="hidden lg:grid grid-cols-4 gap-0 mt-10 max-w-4xl mx-auto">
            {t.howSteps.map((s, i) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setActiveStep(i)}
                className={`flex flex-col items-center text-center p-4 transition cursor-pointer group ${activeStep === i ? '' : 'opacity-60 hover:opacity-80'}`}
              >
                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl mb-2 border-2 transition ${
                  activeStep === i ? 'bg-[#0A4D27] border-[#0A4D27] scale-110 shadow-md' : 'bg-white border-slate-300 group-hover:border-[#0A4D27]'
                }`}>
                  {s.icon}
                </div>
                <div className={`text-[10px] font-black uppercase tracking-wider mb-1 ${activeStep === i ? 'text-[#0A4D27]' : 'text-slate-400'}`}>{s.step}</div>
                <div className="text-xs font-bold text-slate-700 leading-tight">{s.title}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── FOR FARMERS ── */}
      <section id="for-farmers" className="w-full">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 items-stretch">

            {/* Left: Real Farmer feeding cow Image */}
            <div className="relative min-h-[380px] overflow-hidden">
              <img
                src="/images/farmer_feeding.jpg"
                alt="Rural farmer feeding dairy cow green fodder"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              <div className="absolute top-4 left-4">
                <span className="bg-[#0A4D27] text-white text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full shadow">
                  {t.farmerImgBadge}
                </span>
              </div>
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <p className="text-xs font-semibold drop-shadow">{t.farmerImgCaption}</p>
              </div>
            </div>

            {/* Right: Features */}
            <div className="bg-white border-l border-slate-200 p-8 sm:p-10 flex flex-col justify-center">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full w-fit mb-4">
                {t.farmerBadge}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-6 leading-tight">
                {t.farmerHeading}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {t.farmerFeatures.map(({ icon, title, desc }) => (
                  <div key={title} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5 hover:border-emerald-300 hover:bg-emerald-50/50 transition">
                    <div className="text-xl">{icon}</div>
                    <div className="font-bold text-slate-900 text-xs">{title}</div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6">
                <Link to="/report" className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#0A4D27] hover:bg-[#083D1F] text-white text-sm font-bold rounded-lg transition shadow-md">
                  {t.farmerCta}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOR VETS ── */}
      <section id="for-vets" className="w-full bg-slate-50 border-y border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 items-stretch">

            {/* Left: Features */}
            <div className="p-8 sm:p-10 flex flex-col justify-center order-2 lg:order-1">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full w-fit mb-4">
                {t.vetBadge}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-6 leading-tight">
                {t.vetHeading}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {t.vetFeatures.map(({ icon, title, desc }) => (
                  <div key={title} className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5 hover:border-blue-300 hover:bg-blue-50/50 transition">
                    <div className="text-xl">{icon}</div>
                    <div className="font-bold text-slate-900 text-xs">{title}</div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
              <div className="mt-6">
                <Link to="/login?role=vet" className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded-lg transition shadow-md">
                  {t.vetCta}
                </Link>
              </div>
            </div>

            {/* Right: Real Vet Examining Calf Image */}
            <div className="relative min-h-[380px] overflow-hidden order-1 lg:order-2">
              <img
                src="/images/vet_examining_calf.jpg"
                alt="Veterinary officer with stethoscope examining calf"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              <div className="absolute top-4 right-4">
                <span className="bg-blue-700 text-white text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-full shadow">
                  {t.vetImgBadge}
                </span>
              </div>
              <div className="absolute bottom-4 left-4 right-4 text-white">
                <p className="text-xs font-semibold drop-shadow">{t.vetImgCaption}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── TECHNOLOGY PILLARS ── */}
      <section
        id="technology"
        className="w-full relative py-16 bg-cover bg-center bg-fixed"
        style={{ backgroundImage: "url('/images/vet_vaccine.jpg')" }}
      >
        <div className="absolute inset-0 bg-[#0A4D27]/91" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-300 bg-amber-400/15 border border-amber-400/30 px-3 py-1 rounded-full mb-3">
              {t.techBadge}
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white">{t.techHeading}</h2>
            <p className="text-sm text-white/70 mt-2">{t.techSub}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {t.techPillars.map(({ icon, title, items }) => (
              <div key={title} className="bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl p-6 text-white space-y-3 hover:bg-white/15 transition">
                <div className="text-3xl">{icon}</div>
                <h3 className="font-black text-base">{title}</h3>
                <ul className="space-y-1.5">
                  {items.map(item => (
                    <li key={item} className="flex items-start gap-2 text-xs text-white/75">
                      <span className="text-amber-400 mt-0.5 shrink-0">›</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── QUICK ACCESS CARDS ── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="text-center mb-8">
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900">{t.cardsHeading}</h2>
          <p className="text-sm text-slate-500 mt-1">{t.cardsSub}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {t.cards.map(({ to, icon, color, title, desc, cta }) => (
            <Link key={title} to={to} className={`bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col items-center text-center hover:shadow-lg hover:-translate-y-1 hover:border-${color}-300 transition-all group`}>
              <div className={`w-14 h-14 rounded-full bg-${color}-50 border border-${color}-200 flex items-center justify-center text-2xl mb-3 group-hover:scale-110 transition-transform`}>
                {icon}
              </div>
              <h3 className={`font-bold text-slate-900 text-sm leading-tight group-hover:text-${color}-700 transition`}>{title}</h3>
              <p className="text-[11px] text-slate-500 mt-1.5 leading-snug">{desc}</p>
              <span className={`mt-4 text-[11px] font-bold text-${color}-700 group-hover:underline`}>{cta}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* ── FINAL CTA ── */}
      <section className="w-full bg-[#0A4D27] py-14">
        <div className="max-w-3xl mx-auto px-4 text-center space-y-5">
          <h2 className="text-2xl sm:text-3xl font-black text-white">{t.ctaHeading}</h2>
          <p className="text-sm text-white/75 leading-relaxed">
            {t.ctaSub}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link to="/login" className="px-7 py-3 bg-amber-400 hover:bg-amber-300 text-slate-900 font-black text-sm rounded-lg shadow-md transition">
              {t.ctaSignIn}
            </Link>
            <Link to="/report" className="px-7 py-3 bg-white/10 hover:bg-white/20 border border-white/30 text-white font-bold text-sm rounded-lg transition">
              {t.ctaReport}
            </Link>
          </div>
          <div className="pt-2 flex items-center justify-center gap-6 text-xs text-white/50">
            <span>🔐 Secure · OTP Auth</span>
            <span>📱 Mobile-First PWA</span>
            <span>📞 1962 Emergency</span>
          </div>
        </div>
      </section>

    </div>
  );
}
