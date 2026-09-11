import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import PashuRakshaLogo from '../components/PashuRakshaLogo';

const PUNE_DEMO_VETS = [
  {
    id: 51,
    name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)',
    phone: '+91 98220 11001',
    cleanPhone: '+919822011001',
    role: 'vet',
    district: 'Pune',
    block: 'Haveli',
    badge: 'Haveli Sector (2 LSD Cases)',
    badgeColor: 'amber',
    desc: 'Monitoring 2 isolated LSD reports in Uruli Kanchan & Khadakwasla (below threshold).'
  },
  {
    id: 52,
    name: 'Dr. Amit Deshmukh (Baramati Polyclinic)',
    phone: '+91 98220 11002',
    cleanPhone: '+919822011002',
    role: 'vet',
    district: 'Pune',
    block: 'Baramati',
    badge: 'Baramati Sector (FMD Outbreak)',
    badgeColor: 'red',
    desc: 'Managing active Foot & Mouth Disease outbreak cluster (4 cases, Red Zone active).'
  }
];

const PUNE_DEMO_FARMERS = [
  {
    id: 49,
    name: 'Dnyaneshwar Shinde (Wagholi Dairy Farm)',
    phone: '+91 98301 12235',
    cleanPhone: '+919830112235',
    role: 'farmer',
    village: 'Wagholi',
    block: 'Haveli',
    district: 'Pune',
    isHero: true,
    badge: '🎯 LIVE DEMO: Report 3rd LSD Case Here',
    desc: 'Zero previous cases filed. Log in with this account during your presentation to report the 3rd LSD case and trigger the live Epidemic Outbreak ring on the Atlas map (threshold ≥ 3)!'
  },
  {
    id: 48,
    name: 'Rameshwar Jadhav (Shivaji Dairy Farm)',
    phone: '+91 98301 12234',
    cleanPhone: '+919830112234',
    role: 'farmer',
    village: 'Uruli Kanchan',
    block: 'Haveli',
    district: 'Pune',
    badge: 'LSD Case #1 (Uruli Kanchan)',
    badgeColor: 'slate',
    desc: 'Pre-seeded initial nodular lesions report in Uruli Kanchan.'
  },
  {
    id: 53,
    name: 'Popat Patil (Khadakwasla Agro)',
    phone: '+91 98220 55001',
    cleanPhone: '+919822055001',
    role: 'farmer',
    village: 'Khadakwasla',
    block: 'Haveli',
    district: 'Pune',
    badge: 'LSD Case #2 (Khadakwasla)',
    badgeColor: 'slate',
    desc: 'Pre-seeded secondary nodular lesion report in Khadakwasla.'
  },
  {
    id: 54,
    name: 'Suresh Shinde (Malegaon Dairy Producer)',
    phone: '+91 98220 55002',
    cleanPhone: '+919822055002',
    role: 'farmer',
    village: 'Malegaon',
    block: 'Baramati',
    district: 'Pune',
    badge: 'FMD Outbreak Zone (Malegaon)',
    badgeColor: 'red',
    desc: 'Farm located directly inside the active 5km FMD quarantine ring in Baramati.'
  }
];

export default function LoginPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') === 'vet' ? 'vet' : 'farmer';
  const [role, setRole] = useState(initialRole);

  const [phone, setPhone] = useState(initialRole === 'vet' ? '+91 98220 11001' : '+91 98301 12235');
  const [otp, setOtp] = useState('');
  const [name, setName] = useState('');
  const [district, setDistrict] = useState('Pune');

  const [otpSent, setOtpSent] = useState(false);
  const [serverOtpHint, setServerOtpHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingUserText, setLoadingUserText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [demoDirectory, setDemoDirectory] = useState({ vets: [], farmers: [], districts: [] });
  const [showOtherDistricts, setShowOtherDistricts] = useState(false);

  const { user, isAuthenticated, logout, sendOtp, verifyOtp, demoLogin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;
    api.getDemoProfiles()
      .then(data => {
        if (isMounted && data) {
          setDemoDirectory({
            vets: data.vets || [],
            farmers: data.farmers || [],
            districts: data.districts || []
          });
        }
      })
      .catch(() => {});
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    const paramRole = searchParams.get('role');
    if (paramRole === 'vet' || paramRole === 'farmer') {
      setRole(paramRole);
      if (paramRole === 'vet') {
        setPhone('+91 98220 11001');
        setDistrict('Pune');
      } else {
        setPhone('+91 98301 12235');
        setDistrict('Pune');
      }
    }
  }, [searchParams]);

  useEffect(() => {
    const isSwitching = searchParams.get('switch') === '1' || searchParams.get('switch') === 'true';
    if (isAuthenticated && !isSwitching && user) {
      navigate(user.role === 'vet' ? '/dashboard' : '/report', { replace: true });
    }
  }, [isAuthenticated, user, searchParams, navigate]);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!phone || phone.trim().length < 10) {
      setErrorMsg('Please enter a valid mobile number.');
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
    e.preventDefault();
    setErrorMsg('');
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

  const handleQuickLogin = async (quickRole, quickDistrict = 'Pune', quickPhone = null, displayName = '') => {
    setLoading(true);
    setLoadingUserText(displayName ? `Logging in as ${displayName}...` : 'Authenticating demo profile...');
    setErrorMsg('');
    try {
      await demoLogin(quickRole, quickDistrict, quickPhone);
      if (quickRole === 'vet') {
        navigate('/dashboard');
      } else {
        navigate('/report');
      }
    } catch (err) {
      setErrorMsg('Quick login failed: ' + (err.message || 'Please check server connection.'));
    } finally {
      setLoading(false);
      setLoadingUserText('');
    }
  };

  const handleFillForm = (profile) => {
    setRole(profile.role);
    setPhone(profile.phone);
    if (profile.district) setDistrict(profile.district);
    setOtpSent(false);
    setErrorMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const nonPuneVets = (demoDirectory.vets || []).filter(v => v.district && v.district.toLowerCase() !== 'pune');
  const nonPuneFarmers = (demoDirectory.farmers || []).filter(f => f.district && f.district.toLowerCase() !== 'pune');

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#EDF8F2] dark:bg-[#061A14] text-slate-900 dark:text-white py-10 px-4 sm:px-6 flex flex-col items-center justify-center transition-colors duration-200">

      <div className="w-full max-w-xl text-center mb-6 flex flex-col items-center">
        <PashuRakshaLogo className="w-14 h-14 mb-2 drop-shadow-md" />
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          PashuRaksha
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 font-medium">
          National Syndromic Animal Health & Epidemic Surveillance Network
        </p>
      </div>

      <div className="w-full max-w-xl van-card p-6 sm:p-8 space-y-6 transition-all duration-200 shadow-xl">

        {isAuthenticated && user && (
          <div className="p-4 bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/20 rounded-2xl text-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                Active Session Detected
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 font-bold uppercase text-[10px] tracking-wider border border-emerald-200 dark:border-emerald-800">
                {user.role}
              </span>
            </div>
            <div className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
              <span>{user.name}</span>
              {user.district && (
                <span className="text-xs text-slate-500 dark:text-slate-400 font-normal">({user.district} Sector)</span>
              )}
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => navigate(user.role === 'vet' ? '/dashboard' : '/report')}
                className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-full text-xs transition-colors shadow-sm cursor-pointer"
              >
                Continue to Portal →
              </button>
              <button
                type="button"
                onClick={logout}
                className="py-2.5 px-4 bg-orange-500 hover:bg-orange-600 text-white rounded-full text-xs font-bold transition-colors shadow-sm cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        )}

        {/* ROLE SELECTION */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white mb-2">
            Select Portal Role
          </label>
          <div className="grid grid-cols-2 p-1.5 bg-slate-100 dark:bg-[#061A14] rounded-full border border-slate-200 dark:border-emerald-500/20 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setRole('farmer');
                setPhone('+91 98301 12235');
                setDistrict('Pune');
                setOtpSent(false);
              }}
              className={`py-2 px-3 text-xs rounded-full transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 ${
                role === 'farmer'
                  ? "bg-emerald-600 text-white font-bold shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium"
              }`}
            >
              <span>🌾</span>
              <span>Farmer Portal</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRole('vet');
                setPhone('+91 98220 11001');
                setDistrict('Pune');
                setOtpSent(false);
              }}
              className={`py-2 px-3 text-xs rounded-full transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 ${
                role === 'vet'
                  ? "bg-emerald-600 text-white font-bold shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-medium"
              }`}
            >
              <span>🩺</span>
              <span>Veterinary Officer</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-2xl text-red-700 dark:text-red-300 text-xs flex items-center gap-2 font-semibold">
            <span>⚠️</span>
            <span>{errorMsg}</span>
          </div>
        )}

        {loadingUserText && (
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 rounded-2xl text-emerald-800 dark:text-emerald-200 text-xs flex items-center justify-center gap-2 font-bold animate-pulse">
            <span className="animate-spin text-base">⏳</span>
            <span>{loadingUserText}</span>
          </div>
        )}

        {/* OTP / MOBILE SIGN IN FORM */}
        {!otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-white mb-1.5">
                Mobile Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98000 00000"
                className="w-full bg-white dark:bg-[#061A14] border border-slate-300 dark:border-emerald-500/30 rounded-2xl px-4 py-3 text-sm text-slate-900 dark:text-white font-mono placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                required
              />
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Enter your registered 10-digit mobile number.
              </p>
            </div>

            {role === 'vet' && (
              <div>
                <label className="block text-xs font-semibold text-slate-900 dark:text-white mb-1.5">
                  Assigned Veterinary Sector
                </label>
                <select
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full bg-white dark:bg-[#061A14] border border-slate-300 dark:border-emerald-500/30 rounded-2xl px-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 cursor-pointer transition-colors"
                >
                  {['Pune', 'Satara', 'Ahmednagar', 'Howrah'].map(distName => (
                    <option key={distName} value={distName}>
                      {distName} District Sector
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-full font-bold text-sm text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-950/20 transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>{loading ? "Sending OTP..." : "Send Verification Code"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="p-3.5 bg-slate-50 dark:bg-[#061A14] rounded-2xl border border-slate-200 dark:border-emerald-500/20 flex items-center justify-between text-xs">
              <span className="text-slate-700 dark:text-slate-300">
                Code sent to: <strong className="text-slate-900 dark:text-white font-mono">{phone}</strong>
              </span>
              <button
                type="button"
                onClick={() => setOtpSent(false)}
                className="text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 font-bold hover:underline cursor-pointer transition-colors"
              >
                Change
              </button>
            </div>

            {serverOtpHint && (
              <div className="p-2.5 bg-emerald-50 dark:bg-[#061A14] border border-emerald-200 dark:border-emerald-800 rounded-2xl text-slate-700 dark:text-slate-300 text-xs text-center font-mono">
                Sandbox Test Code: <strong className="text-emerald-600 dark:text-emerald-400 text-sm tracking-widest font-bold">{serverOtpHint}</strong>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-900 dark:text-white mb-1.5">
                Enter 6-Digit Verification Code
              </label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full bg-white dark:bg-[#061A14] border border-slate-300 dark:border-emerald-500/30 rounded-2xl px-4 py-3 text-slate-900 dark:text-white font-mono text-center text-xl tracking-[0.4em] font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-colors"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-full font-bold text-sm text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-950/20 transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <span>{loading ? "Verifying..." : "Verify & Sign In"}</span>
            </button>
          </form>
        )}

        {/* GOOGLE SSO */}
        <div className="pt-1">
          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-700"></div>
            <span className="flex-shrink mx-3 text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
              Or official login with
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-700"></div>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 rounded-full bg-white dark:bg-[#061A14] hover:bg-slate-50 dark:hover:bg-emerald-500/10 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-emerald-500/30 text-xs font-bold transition-colors flex items-center justify-center gap-2.5 cursor-pointer shadow-xs"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>Single Sign-On (Google Workspace SSO)</span>
          </button>
        </div>

        {/* ============================================================ */}
        {/* ⚡ HACKATHON JURY EVALUATION PROFILES (PUNE SECTOR) */}
        {/* ============================================================ */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-700/80">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <span className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
                ⚡ Demo Fast-Switch (Pune Sector)
              </span>
            </div>
            <span className="text-[10px] bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 px-2.5 py-0.5 rounded-full font-bold border border-emerald-300 dark:border-emerald-800">
              1-Click Auth
            </span>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-400 mb-3">
            Click any demo profile below for instant 1-click login without needing SMS OTP during evaluation.
          </p>

          {/* Sub-tabs for Pune Vets vs Pune Farmers */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-[#04130e] rounded-xl border border-slate-200 dark:border-emerald-500/20 gap-1 mb-3">
            <button
              type="button"
              onClick={() => setRole('vet')}
              className={`py-1.5 px-2.5 text-xs rounded-lg transition-all flex items-center justify-center gap-1.5 font-bold cursor-pointer ${
                role === 'vet'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>🩺</span>
              <span>Pune Vets (2)</span>
            </button>
            <button
              type="button"
              onClick={() => setRole('farmer')}
              className={`py-1.5 px-2.5 text-xs rounded-lg transition-all flex items-center justify-center gap-1.5 font-bold cursor-pointer ${
                role === 'farmer'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <span>🌾</span>
              <span>Pune Farmers (4)</span>
            </button>
          </div>

          {/* VETS CARDS */}
          {role === 'vet' ? (
            <div className="space-y-2.5">
              {PUNE_DEMO_VETS.map((v) => (
                <div
                  key={v.phone}
                  className="p-3 bg-white dark:bg-[#0b241c] border border-slate-200 dark:border-emerald-500/20 rounded-xl hover:border-emerald-500 dark:hover:border-emerald-400 transition-all shadow-xs flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                        <span>🩺 {v.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Sector: <strong className="text-slate-700 dark:text-slate-300">{v.block}, {v.district}</strong> • <span className="font-mono">{v.phone}</span>
                      </div>
                    </div>
                    <span className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      v.badgeColor === 'red'
                        ? 'bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800'
                        : 'bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                    }`}>
                      {v.badge}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {v.desc}
                  </p>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('vet', 'Pune', v.cleanPhone, v.name)}
                      className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      <span>⚡</span>
                      <span>1-Click Login to Vet Dashboard →</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFillForm(v)}
                      title="Auto-fill phone number in form above"
                      className="py-2 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Fill Form
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            /* FARMERS CARDS */
            <div className="space-y-3">
              {/* HERO CARD: Dnyaneshwar Shinde */}
              {PUNE_DEMO_FARMERS.filter(f => f.isHero).map((f) => (
                <div
                  key={f.phone}
                  className="p-3.5 bg-gradient-to-br from-amber-500/10 via-emerald-500/10 to-teal-500/10 dark:from-amber-500/15 dark:via-emerald-500/15 dark:to-teal-500/15 border-2 border-amber-500/60 dark:border-amber-400/60 rounded-xl shadow-md flex flex-col gap-2.5 relative"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-black text-slate-900 dark:text-white text-xs sm:text-sm flex items-center gap-1.5">
                        <span>⭐ {f.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        Village: <strong>{f.village}</strong>, Block: <strong>{f.block}</strong>, District: <strong>{f.district}</strong> • <span className="font-mono">{f.phone}</span>
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] px-2.5 py-0.5 rounded-full font-black bg-amber-500 text-slate-950 uppercase tracking-wide shadow-xs animate-pulse">
                      🎯 Trigger 3rd Case
                    </span>
                  </div>

                  <div className="p-2.5 bg-amber-50/90 dark:bg-amber-950/40 rounded-lg border border-amber-200 dark:border-amber-800/80 text-[11px] text-amber-950 dark:text-amber-200 space-y-1">
                    <div className="font-bold flex items-center gap-1">
                      <span>💡 Live Outbreak Threshold Demonstration:</span>
                    </div>
                    <p className="leading-snug">
                      Haveli currently has <strong>2 pre-seeded LSD cases</strong> (Uruli Kanchan & Khadakwasla). Click below to log in as Dnyaneshwar, select <strong>Cattle</strong> + <strong>Skin Nodules / Fever</strong>, and submit. The Haveli cluster will cross the <strong>threshold of 3 cases</strong> and immediately trigger the active <strong>Red Outbreak Ring</strong> live on the Atlas map!
                    </p>
                  </div>

                  <div className="flex gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('farmer', 'Pune', f.cleanPhone, f.name)}
                      className="flex-1 py-2.5 px-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                    >
                      <span>⚡</span>
                      <span>1-Click Login & Report Incident →</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFillForm(f)}
                      title="Auto-fill phone number in form above"
                      className="py-2.5 px-3 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer border border-amber-300 dark:border-amber-800"
                    >
                      Fill Form
                    </button>
                  </div>
                </div>
              ))}

              {/* OTHER PUNE FARMERS */}
              {PUNE_DEMO_FARMERS.filter(f => !f.isHero).map((f) => (
                <div
                  key={f.phone}
                  className="p-3 bg-white dark:bg-[#0b241c] border border-slate-200 dark:border-emerald-500/20 rounded-xl hover:border-emerald-500 dark:hover:border-emerald-400 transition-all shadow-xs flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white text-xs flex items-center gap-1.5">
                        <span>🌾 {f.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Location: <strong className="text-slate-700 dark:text-slate-300">{f.village}, {f.block}</strong> • <span className="font-mono">{f.phone}</span>
                      </div>
                    </div>
                    <span className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      f.badgeColor === 'red'
                        ? 'bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
                    }`}>
                      {f.badge}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {f.desc}
                  </p>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickLogin('farmer', 'Pune', f.cleanPhone, f.name)}
                      className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      <span>⚡</span>
                      <span>Login as Farmer →</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFillForm(f)}
                      title="Auto-fill phone number in form above"
                      className="py-2 px-3 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Fill Form
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* OPTIONAL EXPANDABLE: Other Districts */}
          <div className="mt-3 text-center">
            <button
              type="button"
              onClick={() => setShowOtherDistricts(!showOtherDistricts)}
              className="text-[11px] text-slate-500 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 underline cursor-pointer transition-colors"
            >
              {showOtherDistricts ? '▲ Hide other district demo accounts' : '▼ View other districts (Satara, Ahmednagar, Howrah)'}
            </button>

            {showOtherDistricts && (
              <div className="mt-2.5 p-3 bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/20 rounded-xl text-left space-y-2 text-xs">
                <div className="font-bold text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Additional Demonstration Profiles:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {nonPuneVets.map(v => (
                    <button
                      key={v.phone}
                      type="button"
                      onClick={() => handleQuickLogin('vet', v.district, v.phone, v.name)}
                      className="p-2 bg-white dark:bg-[#0b241c] border border-slate-200 dark:border-emerald-500/20 rounded-lg text-left hover:border-emerald-500 cursor-pointer"
                    >
                      <div className="font-bold text-slate-900 dark:text-white text-xs">🩺 {v.name}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{v.block}, {v.district} • {v.phone}</div>
                    </button>
                  ))}
                  {nonPuneFarmers.map(f => (
                    <button
                      key={f.phone}
                      type="button"
                      onClick={() => handleQuickLogin('farmer', f.district, f.phone, f.name)}
                      className="p-2 bg-white dark:bg-[#0b241c] border border-slate-200 dark:border-emerald-500/20 rounded-lg text-left hover:border-emerald-500 cursor-pointer"
                    >
                      <div className="font-bold text-slate-900 dark:text-white text-xs">🌾 {f.name}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400">{f.village || f.block}, {f.district} • {f.phone}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="text-center pt-2 border-t border-slate-200 dark:border-slate-700">
          <Link to="/" className="text-xs text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300 hover:underline font-bold transition-colors">
            ← Back to PashuRaksha Home
          </Link>
        </div>

      </div>

      <div className="mt-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1">
        <p className="flex items-center justify-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block animate-pulse"></span>
          <span className="font-semibold">Platform Status: Operational</span>
          <span>•</span>
          <span>256-bit TLS Encrypted</span>
        </p>
        <p className="text-[11px]">
          © {new Date().getFullYear()} PashuRaksha National Animal Health Network. All rights reserved.
        </p>
      </div>

    </div>
  );
}