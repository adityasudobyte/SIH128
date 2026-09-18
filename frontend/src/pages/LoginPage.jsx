import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import api from '../services/api';
import PashuRakshaLogo from '../components/PashuRakshaLogo';

const DEFAULT_VETS = [
  { id: 51, name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)', phone: '+91 98220 11001', role: 'vet', district: 'Pune', block: 'Haveli' },
  { id: 52, name: 'Dr. Amit Deshmukh (Baramati Polyclinic)', phone: '+91 98220 11002', role: 'vet', district: 'Pune', block: 'Baramati' },
  { id: 38, name: 'Dr. Ishani (Khed • IVR Gateway)', phone: '+91 80179 54051', role: 'vet', district: 'Pune', block: 'Khed' }
];

const DEFAULT_FARMERS = [
  { id: 49, name: 'Dnyaneshwar Shinde (Wagholi • FMD Herd Farm)', phone: '+91 98301 12235', role: 'farmer', district: 'Pune', block: 'Haveli', village: 'Wagholi' },
  { id: 48, name: 'Rameshwar Jadhav (Shivaji Dairy Farm)', phone: '+91 98301 12234', role: 'farmer', district: 'Pune', block: 'Haveli', village: 'Uruli Kanchan' },
  { id: 53, name: 'Popat Patil (Theur Agro Unit)', phone: '+91 98220 55001', role: 'farmer', district: 'Pune', block: 'Haveli', village: 'Theur' },
  { id: 54, name: 'Suresh Shinde (Malegaon • LSD Case 1)', phone: '+91 98220 55002', role: 'farmer', district: 'Pune', block: 'Baramati', village: 'Malegaon' },
  { id: 55, name: 'Tanaji Ghadge (Songaon • LSD Case 2)', phone: '+91 98220 55003', role: 'farmer', district: 'Pune', block: 'Baramati', village: 'Songaon' },
  { id: 56, name: 'Nitin Jagtap (Kavthe • Live LSD Demo Trigger)', phone: '+91 98220 55004', role: 'farmer', district: 'Pune', block: 'Baramati', village: 'Kavthe' }
];

const LOGIN_CONTENT = {
  en: {
    backHome: "← Back to Home",
    loginTitle: "Login",
    activeSession: "Active Session:",
    continuePortal: "Continue to Portal →",
    signOut: "Sign Out",
    tab1Label: "Tab 1",
    tab1Title: "Farmer / Citizen Sign In",
    tab1Sub: "(Farmer / Citizen)",
    tab2Label: "Tab 2",
    tab2Title: "Veterinary Officer / Lab",
    tab2Sub: "(VO / Dispensary / Lab)",
    mobileLabel: "Mobile Number",
    mobilePlaceholder: "10-digit mobile number",
    otpLabel: "Enter 6-digit OTP",
    sendOtp: "Send OTP",
    resendOtp: "Resend Code",
    otpPlaceholder: "Enter 6-digit OTP",
    sandboxHint: "Sandbox Test Code:",
    verifyBtn: "Verify OTP & Proceed →",
    processing: "Processing...",
    vetToggleLabel: "Veterinary Officer / Lab Login",
    registeredVets: "Registered Veterinary Practitioners (VCI Licensed / DSC Token)",
    districtLabel: "District *",
    blockLabel: "Block *",
    quickDemoLabel: "Quick Demonstration Login",
    demoTag: "Pune Database",
    googleSso: "Single Sign-On (Google Workspace)",
    backHomeBottom: "← Back to Surveillance Portal Home",
    footerText: "PashuRaksha Epizootic Surveillance Platform · Secure Connection · TLS 1.3",
    footerHelpline: "24x7 Emergency Helpline:",
  },
  hi: {
    backHome: "← होम पर जाएं",
    loginTitle: "लॉगिन",
    activeSession: "सक्रिय सत्र:",
    continuePortal: "पोर्टल पर आगे बढ़ें →",
    signOut: "लॉगआउट",
    tab1Label: "टैब 1",
    tab1Title: "किसान / नागरिक प्रवेश",
    tab1Sub: "(पशुपालक / किसान)",
    tab2Label: "टैब 2",
    tab2Title: "पशु चिकित्सा अधिकारी / लैब",
    tab2Sub: "(पशु चिकित्सक / लैब)",
    mobileLabel: "मोबाइल नंबर",
    mobilePlaceholder: "१० अंकों का मोबाइल नंबर",
    otpLabel: "६ अंकों का OTP दर्ज करें",
    sendOtp: "OTP भेजें",
    resendOtp: "पुनः OTP भेजें",
    otpPlaceholder: "६ अंकों का OTP दर्ज करें",
    sandboxHint: "सैंडबॉक्स टेस्ट कोड:",
    verifyBtn: "OTP सत्यापित कर प्रवेश करें →",
    processing: "प्रक्रिया जारी...",
    vetToggleLabel: "पशु चिकित्सा अधिकारी / लैब लॉगिन",
    registeredVets: "पंजीकृत पशु चिकित्सक (VCI लाइसेंस प्राप्त / DSC टोकन)",
    districtLabel: "ज़िला *",
    blockLabel: "प्रखंड / तहसील *",
    quickDemoLabel: "त्वरित प्रदर्शन लॉगिन",
    demoTag: "पुणे डेटाबेस",
    googleSso: "गूगल द्वारा साइन इन करें (Google SSO)",
    backHomeBottom: "← निगरानी पोर्टल होम पर वापस जाएं",
    footerText: "पशुरक्षा महामारी निगरानी प्रणाली · सुरक्षित कनेक्शन · TLS 1.3",
    footerHelpline: "२४x७ आपातकालीन हेल्पलाइन:",
  },
  mr: {
    backHome: "← मुख्यपृष्ठावर जा",
    loginTitle: "लॉगिन",
    activeSession: "सक्रिय सत्र:",
    continuePortal: "पोर्टलवर पुढे जा →",
    signOut: "लॉगआउट करा",
    tab1Label: "टॅब १",
    tab1Title: "शेतकरी / नागरिक प्रवेश",
    tab1Sub: "(शेतकरी व नागरिक)",
    tab2Label: "टॅब २",
    tab2Title: "पशुवैद्यकीय अधिकारी / लॅब",
    tab2Sub: "(पशुवैद्यकीय अधिकारी)",
    mobileLabel: "मोबाईल क्रमांक",
    mobilePlaceholder: "१० अंकी मोबाईल नंबर",
    otpLabel: "६ अंकी OTP टाका",
    sendOtp: "OTP पाठवा",
    resendOtp: "पुन्हा कोड पाठवा",
    otpPlaceholder: "६ अंकी OTP टाका",
    sandboxHint: "सँडबॉक्स चाचणी कोड:",
    verifyBtn: "OTP तपासा आणि प्रवेश करा →",
    processing: "प्रक्रिया सुरू आहे...",
    vetToggleLabel: "पशुवैद्यकीय अधिकारी / प्रयोगशाळा लॉगिन",
    registeredVets: "नोंदणीकृत पशुवैद्यकीय अधिकारी (VCI परवानाधारक / DSC टोकन)",
    districtLabel: "जिल्हा *",
    blockLabel: "तालुका *",
    quickDemoLabel: "डेमो खाती तात्काळ प्रवेश",
    demoTag: "पुणे डेटाबेस",
    googleSso: "गुगल द्वारे साइन इन करा (Google SSO)",
    backHomeBottom: "← मुख्य पाळत पोर्टलवर परत जा",
    footerText: "पशुरक्षा आजार नियंत्रण व पाळत पोर्टल · सुरक्षित कनेक्शन · TLS 1.3",
    footerHelpline: "२४x७ तातडीची हेल्पलाइन:",
  }
};

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'vet' ? 'vet' : 'farmer';
  const [role, setRole] = useState(initialRole);

  const [phone, setPhone] = useState(initialRole === 'vet' ? '+91 98220 11001' : '+91 98301 12235');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [district, setDistrict] = useState('Pune');
  const [block, setBlock] = useState('Haveli');

  const [otpSent, setOtpSent] = useState(false);
  const [serverOtpHint, setServerOtpHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [demoDirectory, setDemoDirectory] = useState({ vets: DEFAULT_VETS, farmers: DEFAULT_FARMERS, districts: ['Pune'] });

  const { user, isAuthenticated, logout, sendOtp, verifyOtp, demoLogin } = useAuth();
  const { lang, changeLanguage } = useLanguage();
  const navigate = useNavigate();

  const t = LOGIN_CONTENT[lang] || LOGIN_CONTENT.en;

  useEffect(() => {
    let isMounted = true;
    api.getDemoProfiles()
      .then(data => {
        if (isMounted && data && (data.vets?.length || data.farmers?.length)) {
          setDemoDirectory({
            vets: data.vets?.length ? data.vets : DEFAULT_VETS,
            farmers: data.farmers?.length ? data.farmers : DEFAULT_FARMERS,
            districts: data.districts || ['Pune']
          });
        }
      })
      .catch(() => { });
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    const paramRole = searchParams.get('role');
    if (paramRole === 'vet' || paramRole === 'farmer') {
      setRole(paramRole);
      if (paramRole === 'vet') {
        setPhone('+91 98220 11001');
        setDistrict('Pune');
        setBlock('Haveli');
      } else {
        setPhone('+91 98301 12235');
        setDistrict('Pune');
        setBlock('Haveli');
      }
    }
  }, [searchParams]);

  useEffect(() => {
    const redirectTarget = searchParams.get('redirect');
    if (redirectTarget && isAuthenticated && user) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isAuthenticated, user, searchParams, navigate]);

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    setErrorMsg('');
    if (!phone || phone.trim().length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }

    setLoading(true);
    try {
      const res = await sendOtp(phone);
      setOtpSent(true);
      if (res.otp) {
        setServerOtpHint(String(res.otp));
        setOtp(String(res.otp));
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to send OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    setErrorMsg('');

    // If OTP hasn't been sent yet, send it and fill hint
    if (!otpSent) {
      await handleSendOtp();
      return;
    }

    if (!otp || otp.trim().length !== 6) {
      setErrorMsg('Please enter a 6-digit verification code.');
      return;
    }

    setLoading(true);
    try {
      await verifyOtp(phone, otp, role, name, district);
      if (role === 'vet') {
        navigate('/dashboard');
      } else {
        navigate('/report');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Invalid OTP code. Please check and retry.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    const apiBase = import.meta.env.VITE_API_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : '');
    const authUrl = `${apiBase}/api/auth/google`;

    const width = 500;
    const height = 600;
    const left = window.screen.width / 2 - width / 2;
    const top = window.screen.height / 2 - height / 2;

    window.open(
      authUrl,
      'PashuRakshaGoogleLogin',
      `width=${width},height=${height},top=${top},left=${left}`
    );

    const messageHandler = (event) => {
      if (event.data?.type === 'GOOGLE_AUTH_SUCCESS') {
        window.removeEventListener('message', messageHandler);
        const { token, user } = event.data.payload;
        if (token) {
          localStorage.setItem('pashu_token', token);
          if (user) localStorage.setItem('pashu_user', JSON.stringify(user));
          window.location.href = '/dashboard';
        }
      } else if (event.data?.type === 'GOOGLE_AUTH_FAILURE') {
        window.removeEventListener('message', messageHandler);
        setErrorMsg(event.data?.error || 'Google authentication failed.');
      }
    };
    window.addEventListener('message', messageHandler);
  };

  const handleQuickLogin = async (quickRole, quickDistrict = null, quickPhone = null) => {
    setLoading(true);
    setErrorMsg('');
    try {
      await demoLogin(quickRole, quickDistrict, quickPhone);
      if (quickRole === 'vet') {
        navigate('/dashboard');
      } else {
        navigate('/report');
      }
    } catch (err) {
      setErrorMsg('Quick login failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Strictly display Pune profiles
  const rawProfiles = (role === 'vet' ? demoDirectory.vets : demoDirectory.farmers) || [];
  const displayedProfiles = rawProfiles.filter(
    p => !p.district || p.district.toLowerCase() === 'pune'
  );

  return (
    <div className="min-h-screen bg-[#F4F3ED] text-slate-800 antialiased flex flex-col justify-between">
      
      {/* 1. PASHURAKSHA TOPBAR (ZERO OVERLAPPING) */}
      <header className="w-full bg-[#0A4D27] text-white shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <PashuRakshaLogo className="w-8 h-8 transition-transform group-hover:scale-105 shrink-0" />
            <div>
              <div className="font-black text-sm tracking-tight leading-tight">PashuRaksha</div>
              <div className="text-[10px] text-white/60 hidden sm:block">Livestock Health Surveillance Network</div>
            </div>
          </Link>
          
          <div className="flex items-center gap-3 shrink-0">
            {/* Language Switcher */}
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
                  className={`px-2 py-0.5 rounded transition-all cursor-pointer text-[11px] ${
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

            <Link to="/" className="text-[11px] text-white/80 hover:text-white transition font-medium whitespace-nowrap">
              {t.backHome}
            </Link>
          </div>
        </div>
      </header>

      {/* 2. CENTERED LOGIN CARD */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-[500px] bg-white rounded-xl shadow-md border border-slate-200/90 p-6 sm:p-8 space-y-6">
          
          <h1 className="text-2xl font-bold text-slate-900 text-center tracking-tight">
            {t.loginTitle}
          </h1>

          {/* ACTIVE SESSION BANNER (IF ALREADY SIGNED IN) */}
          {isAuthenticated && user && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 font-medium">{t.activeSession}</span>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold uppercase text-[10px]">
                  {user.role}
                </span>
              </div>
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <span>{user.name}</span>
                {user.district && <span className="text-slate-500 font-normal">({user.district} Sector)</span>}
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate(user.role === 'vet' ? '/dashboard' : '/report')}
                  className="flex-1 py-1.5 px-3 bg-[#0A4D27] hover:bg-[#073A1D] text-white font-bold rounded text-xs transition cursor-pointer"
                >
                  {t.continuePortal}
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="py-1.5 px-3 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded text-xs font-bold transition cursor-pointer"
                >
                  {t.signOut}
                </button>
              </div>
            </div>
          )}

          {/* DUAL TABS */}
          <div className="grid grid-cols-2 gap-2">
            
            {/* Tab 1: Farmer / Citizen */}
            <div className="flex flex-col items-center">
              <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider mb-1 ${
                role === 'farmer' ? 'bg-[#0A4D27] text-white' : 'bg-slate-200 text-slate-600'
              }`}>
                {t.tab1Label}
              </span>
              <button
                type="button"
                onClick={() => {
                  setRole('farmer');
                  setPhone('+91 98301 12235');
                  setDistrict('Pune');
                  setBlock('Haveli');
                  setOtpSent(false);
                }}
                className={`w-full py-2.5 px-2 text-center rounded border transition text-xs flex flex-col items-center justify-center cursor-pointer ${
                  role === 'farmer'
                    ? 'border-t-2 border-t-[#0A4D27] border-slate-200 bg-white shadow-xs font-bold text-slate-900'
                    : 'border-transparent bg-slate-50 text-slate-500 hover:text-slate-800 font-medium'
                }`}
              >
                <span>{t.tab1Title}</span>
                <span className="text-[11px] text-slate-500">{t.tab1Sub}</span>
              </button>
            </div>

            {/* Tab 2: Veterinary Officer / Lab */}
            <div className="flex flex-col items-center">
              <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider mb-1 ${
                role === 'vet' ? 'bg-[#0A4D27] text-white' : 'bg-slate-200 text-slate-600'
              }`}>
                {t.tab2Label}
              </span>
              <button
                type="button"
                onClick={() => {
                  setRole('vet');
                  setPhone('+91 98220 11001');
                  setDistrict('Pune');
                  setBlock('Haveli');
                  setOtpSent(false);
                }}
                className={`w-full py-2.5 px-2 text-center rounded border transition text-xs flex flex-col items-center justify-center cursor-pointer ${
                  role === 'vet'
                    ? 'border-t-2 border-t-[#0A4D27] border-slate-200 bg-white shadow-xs font-bold text-slate-900'
                    : 'border-transparent bg-slate-50 text-slate-500 hover:text-slate-800 font-medium'
                }`}
              >
                <span>{t.tab2Title}</span>
                <span className="text-[11px] text-slate-500">{t.tab2Sub}</span>
              </button>
            </div>

          </div>

          {/* ERROR ALERT */}
          {errorMsg && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-800 text-xs flex items-center gap-2 font-medium">
              <span>⚠️</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* FORM BODY */}
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            
            {/* Phone Number Input Row */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {t.mobileLabel}
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 flex rounded-md shadow-2xs border border-slate-300 overflow-hidden focus-within:ring-2 focus-within:ring-[#0A4D27]">
                  <span className="bg-slate-100 text-slate-700 text-xs font-bold font-mono px-3 py-2.5 border-r border-slate-300 flex items-center">
                    +91
                  </span>
                  <input
                    type="tel"
                    value={phone.replace(/^\+91\s*/, '')}
                    onChange={(e) => setPhone('+91 ' + e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder={t.mobilePlaceholder}
                    className="flex-1 px-3 py-2.5 text-xs sm:text-sm font-mono text-slate-900 focus:outline-none"
                    required
                  />
                </div>
              </div>
            </div>

            {/* OTP Input Row */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  {t.otpLabel}
                </label>
                {!otpSent ? (
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={loading}
                    className="text-[11px] font-bold text-[#0A4D27] hover:underline cursor-pointer"
                  >
                    {t.sendOtp}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSendOtp}
                    disabled={loading}
                    className="text-[11px] font-bold text-[#0A4D27] hover:underline cursor-pointer"
                  >
                    {t.resendOtp}
                  </button>
                )}
              </div>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder={t.otpPlaceholder}
                className="w-full bg-white border border-slate-300 rounded-md px-3.5 py-2.5 text-slate-900 font-mono text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-[#0A4D27]"
              />
            </div>

            {/* Test OTP Hint */}
            {serverOtpHint && (
              <div className="p-2 bg-emerald-50 border border-emerald-200 rounded text-center text-xs text-slate-700 font-mono">
                {t.sandboxHint} <strong className="text-emerald-800 text-sm font-bold tracking-widest">{serverOtpHint}</strong>
              </div>
            )}

            {/* Primary Action Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#0A4D27] hover:bg-[#073A1D] text-white font-bold text-xs sm:text-sm rounded-md shadow-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <span>{loading ? t.processing : t.verifyBtn}</span>
            </button>

            {/* Switch Toggle for Veterinary Officer / Lab Login */}
            <div className="pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between py-1">
                <span className="text-xs font-semibold text-slate-700">
                  {t.vetToggleLabel}
                </span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={role === 'vet'}
                    onChange={(e) => {
                      const nextRole = e.target.checked ? 'vet' : 'farmer';
                      setRole(nextRole);
                      setPhone(nextRole === 'vet' ? '+91 98220 11001' : '+91 98301 12235');
                      setOtpSent(false);
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#0A4D27]"></div>
                </label>
              </div>

              {/* VET CREDENTIALS SUB-SECTION */}
              {role === 'vet' && (
                <div className="mt-3 p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-3">
                  <div className="text-[11px] font-bold text-slate-700">
                    {t.registeredVets}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.districtLabel}
                      </label>
                      <select
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#0A4D27]"
                      >
                        <option value="Pune">Pune</option>
                        <option value="Satara">Satara</option>
                        <option value="Ahmednagar">Ahmednagar</option>
                        <option value="Howrah">Howrah</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        {t.blockLabel}
                      </label>
                      <select
                        value={block}
                        onChange={(e) => setBlock(e.target.value)}
                        className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#0A4D27]"
                      >
                        <option value="Haveli">Haveli</option>
                        <option value="Baramati">Baramati</option>
                        <option value="Khed">Khed</option>
                        <option value="Shirur">Shirur</option>
                        <option value="Daund">Daund</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>

          </form>

          {/* DEMO PROFILES SECTION FOR INSTANT 1-CLICK TESTING */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                {t.quickDemoLabel} ({role === 'vet' ? 'Officers' : 'Farmers'})
              </span>
              <span className="text-[10px] bg-emerald-50 border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded font-mono font-bold">
                {t.demoTag}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {displayedProfiles.slice(0, 4).map(p => (
                <button
                  key={p.id || p.phone}
                  type="button"
                  onClick={() => handleQuickLogin(p.role, p.district, p.phone)}
                  disabled={loading}
                  className="p-2.5 bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 rounded text-left transition cursor-pointer flex flex-col text-xs shadow-2xs group"
                >
                  <span className="font-bold text-slate-900 group-hover:text-emerald-800 truncate">
                    {p.role === 'vet' ? '🩺' : '🌾'} {p.name}
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono mt-0.5">
                    {p.phone}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* GOOGLE SSO & BACK HOME */}
          <div className="pt-2 flex flex-col gap-2 text-center">
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full py-2 px-3 border border-slate-300 hover:bg-slate-50 rounded text-xs font-semibold text-slate-700 flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>{t.googleSso}</span>
            </button>

            <Link
              to="/"
              className="text-xs text-[#0A4D27] hover:underline font-bold transition mt-1"
            >
              {t.backHomeBottom}
            </Link>
          </div>

        </div>
      </main>

      {/* FOOTER */}
      <footer className="w-full bg-[#0A4D27] text-white py-4 text-center text-xs space-y-1">
        <p className="text-white/70">
          {t.footerText}
        </p>
        <p className="font-semibold text-white/90">
          {t.footerHelpline} <strong className="text-amber-300">1962</strong>
        </p>
      </footer>

    </div>
  );
}