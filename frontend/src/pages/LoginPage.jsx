import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import PashuRakshaLogo from '../components/PashuRakshaLogo';

const DEFAULT_VETS = [
  { id: 51, name: 'Dr. Rajesh Kulkarni (Haveli Dispensary)', phone: '+91 98220 11001', role: 'vet', district: 'Pune', block: 'Haveli' },
  { id: 52, name: 'Dr. Amit Deshmukh (Baramati Polyclinic)', phone: '+91 98220 11002', role: 'vet', district: 'Pune', block: 'Baramati' },
  { id: 38, name: 'Dr. Ishani (Khed • IVR Gateway)', phone: '+91 80179 54051', role: 'vet', district: 'Pune', block: 'Khed' }
];

const DEFAULT_FARMERS = [
  { id: 49, name: 'Dnyaneshwar Shinde (Wagholi Dairy Farm)', phone: '+91 98301 12235', role: 'farmer', district: 'Pune', block: 'Haveli', village: 'Wagholi' },
  { id: 48, name: 'Rameshwar Jadhav (Shivaji Dairy Farm)', phone: '+91 98301 12234', role: 'farmer', district: 'Pune', block: 'Haveli', village: 'Uruli Kanchan' },
  { id: 53, name: 'Popat Patil (Theur Agro Unit)', phone: '+91 98220 55001', role: 'farmer', district: 'Pune', block: 'Haveli', village: 'Theur' },
  { id: 54, name: 'Suresh Shinde (Malegaon Dairy Producer)', phone: '+91 98220 55002', role: 'farmer', district: 'Pune', block: 'Baramati', village: 'Malegaon' },
  { id: 55, name: 'Tanaji Ghadge (Songaon Dairy Farm)', phone: '+91 98220 55003', role: 'farmer', district: 'Pune', block: 'Baramati', village: 'Songaon' },
  { id: 56, name: 'Nitin Jagtap (Kavthe Agro Unit)', phone: '+91 98220 55004', role: 'farmer', district: 'Pune', block: 'Baramati', village: 'Kavthe' }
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
  const [errorMsg, setErrorMsg] = useState('');

  const [demoDirectory, setDemoDirectory] = useState({ vets: DEFAULT_VETS, farmers: DEFAULT_FARMERS, districts: ['Pune'] });

  const { user, isAuthenticated, logout, sendOtp, verifyOtp, demoLogin } = useAuth();
  const navigate = useNavigate();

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

  // Strictly display ONLY Pune demonstration profiles
  const rawProfiles = (role === 'vet' ? demoDirectory.vets : demoDirectory.farmers) || [];
  const displayedProfiles = rawProfiles.filter(
    p => !p.district || p.district.toLowerCase() === 'pune'
  );

  return (
    <div className="min-h-[calc(100vh-80px)] bg-[#EDF8F2] dark:bg-[#061A14] text-slate-900 dark:text-white py-10 px-4 sm:px-6 flex flex-col items-center justify-center transition-colors duration-200">

      <div className="w-full max-w-md text-center mb-6 flex flex-col items-center">
        <PashuRakshaLogo className="w-14 h-14 mb-2 drop-shadow-md" />
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
          PashuRaksha
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 font-medium">
          National Syndromic Animal Health & Epidemic Surveillance Network
        </p>
      </div>

      <div className="w-full max-w-md van-card p-6 sm:p-8 space-y-6 transition-all duration-200 shadow-xl">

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

        <div className="pt-1">
          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-700"></div>
            <span className="flex-shrink mx-3 text-[10px] text-slate-400 dark:text-slate-500 font-bold uppercase tracking-wider">
              Or continue with
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-700"></div>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full py-3 px-4 rounded-full bg-white dark:bg-[#061A14] hover:bg-slate-50 dark:hover:bg-emerald-500/10 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-emerald-500/30 text-xs font-bold transition-colors flex items-center justify-center gap-2.5 cursor-pointer shadow-xs"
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

        {/* DEMO DIRECTORY SECTION */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Demo Directory ({role === 'vet' ? 'Veterinary Officers' : 'Livestock Farmers'})
            </span>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 rounded-full font-mono font-semibold">
              Live DB
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
            {displayedProfiles.map(p => {
              const isIvr = p.phone?.includes('80179') || p.name?.toLowerCase().includes('ivr');
              return (
                <button
                  key={p.id || p.phone}
                  type="button"
                  onClick={() => handleQuickLogin(p.role, p.district, p.phone)}
                  disabled={loading}
                  className={`p-3 rounded-2xl border text-slate-900 dark:text-white text-xs font-semibold transition-all flex flex-col items-start gap-1 cursor-pointer text-left group shadow-xs ${
                    isIvr
                      ? 'bg-sky-50/50 dark:bg-sky-950/20 border-sky-300 dark:border-sky-800/80 hover:border-sky-500'
                      : 'bg-slate-50 dark:bg-[#061A14] hover:bg-slate-100 dark:hover:bg-emerald-500/10 border-slate-200 dark:border-emerald-500/20'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate max-w-[130px]">
                      {p.role === 'vet' ? (isIvr ? '📞' : '🩺') : '🌾'} {p.name}
                    </span>
                    {p.district && (
                      <span className={`text-[10px] px-2 py-0.5 rounded-full font-mono shrink-0 ${
                        isIvr
                          ? 'text-sky-700 dark:text-sky-300 bg-sky-100 dark:bg-sky-950/60 border border-sky-300 dark:border-sky-800 font-bold'
                          : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800'
                      }`}>
                        {isIvr ? 'Pune • IVR' : p.district}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between w-full">
                    <span>{isIvr ? 'Taluka Khed (IVR Hotline)' : p.block ? `Taluka ${p.block}` : (p.role === 'vet' ? 'Field Officer' : 'Farmer')}</span>
                    <span className="font-mono">{p.phone}</span>
                  </div>
                </button>
              );
            })}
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