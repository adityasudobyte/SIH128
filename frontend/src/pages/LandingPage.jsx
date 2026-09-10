import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isVet, demoLogin } = useAuth();

  const handleEnterFarmer = () => {
    if (isAuthenticated) {
      navigate(user?.role === 'farmer' ? '/report' : '/report');
    } else {
      navigate('/login?role=farmer');
    }
  };

  const handleEnterVet = () => {
    if (isAuthenticated) {
      navigate('/dashboard');
    } else {
      navigate('/login?role=vet');
    }
  };

  return (
    <div className="min-h-screen bg-[#080C15] text-slate-100 flex flex-col selection:bg-emerald-500/30 selection:text-emerald-300">
      
      <section className="relative pt-16 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full flex flex-col items-center text-center">
        
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-gradient-to-r from-emerald-500/15 via-cyan-500/15 to-indigo-500/15 blur-3xl rounded-full pointer-events-none -z-10" />

        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-bold tracking-wide uppercase shadow-lg shadow-emerald-950/40 mb-6 animate-pulse">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>National Livestock Epidemic Surveillance Network</span>
        </div>

        <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black text-white tracking-tight leading-[1.1] max-w-5xl">
          AI-Powered Animal Health &{' '}
          <span className="bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500 bg-clip-text text-transparent">
            Epidemic Radar
          </span>
        </h1>

        <p className="mt-6 text-base sm:text-xl text-slate-400 max-w-3xl leading-relaxed font-normal">
          Empowering livestock farmers with instantaneous multimodal disease diagnosis, while giving veterinary authorities real-time PostGIS geospatial outbreak tracking and rapid containment broadcasting.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4 w-full max-w-md sm:max-w-none">
          <button
            onClick={handleEnterFarmer}
            className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-base shadow-xl shadow-emerald-950/60 hover:shadow-emerald-900/80 transition-all transform hover:-translate-y-0.5 cursor-pointer flex items-center justify-center gap-3 border border-emerald-400/30"
          >
            <span>🌾</span>
            <span>{isAuthenticated && !isVet ? "Open Farmer Health Portal" : "Farmer Health Assistant"}</span>
            <span className="text-emerald-200">→</span>
          </button>

          <button
            onClick={handleEnterVet}
            className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-slate-900/90 hover:bg-slate-800 text-cyan-300 font-bold text-base border border-cyan-700/60 shadow-xl shadow-black/60 hover:border-cyan-500 transition-all transform hover:-translate-y-0.5 cursor-pointer flex items-center justify-center gap-3 backdrop-blur-xl"
          >
            <span>🩺</span>
            <span>{isAuthenticated && isVet ? "Launch Vet Command Center" : "Veterinary Command Center"}</span>
            <span className="text-cyan-400">→</span>
          </button>
        </div>

        <div className="mt-6 text-xs text-slate-400 flex items-center gap-2">
          {!isAuthenticated ? (
            <>
              <span>Already registered?</span>
              <Link to="/login" className="text-emerald-400 hover:text-emerald-300 font-bold underline underline-offset-4">
                Sign In with OTP / Password
              </Link>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-2.5 bg-slate-900/90 px-4 py-2 rounded-2xl border border-cyan-700/70 shadow-lg text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-slate-300">
                Official Session: <strong className="text-white">{user?.name || (isVet ? 'Vet Officer' : 'Farmer')}</strong>
                <span className="text-cyan-400 font-mono text-[11px] ml-1">
                  ({isVet ? 'Veterinary Officer' : 'Livestock Farmer'}{user?.district ? ` • ${user.district}` : ''})
                </span>
              </span>
              <button
                type="button"
                onClick={isVet ? handleEnterVet : handleEnterFarmer}
                className="px-3 py-1 bg-cyan-950 hover:bg-cyan-900 text-cyan-300 border border-cyan-700/60 rounded-xl font-bold transition flex items-center gap-1 cursor-pointer"
              >
                <span>{isVet ? 'Go to Dashboard' : 'Go to Portal'}</span>
                <span>→</span>
              </button>
            </div>
          )}
        </div>

        <div className="mt-16 w-full grid grid-cols-2 md:grid-cols-4 gap-4 p-6 rounded-3xl bg-slate-900/60 border border-slate-800/80 backdrop-blur-xl shadow-2xl">
          <div className="text-center p-3 border-r border-slate-800/80 last:border-none">
            <div className="text-2xl sm:text-3xl font-black text-emerald-400">98.2%</div>
            <div className="text-xs text-slate-400 font-semibold mt-1">Diagnostic Accuracy</div>
          </div>
          <div className="text-center p-3 border-r border-slate-800/80 last:border-none">
            <div className="text-2xl sm:text-3xl font-black text-cyan-400">10 km</div>
            <div className="text-xs text-slate-400 font-semibold mt-1">PostGIS Spatial Radar</div>
          </div>
          <div className="text-center p-3 border-r border-slate-800/80 last:border-none">
            <div className="text-2xl sm:text-3xl font-black text-amber-400">&lt; 3 sec</div>
            <div className="text-xs text-slate-400 font-semibold mt-1">Real-time Triage Response</div>
          </div>
          <div className="text-center p-3">
            <div className="text-2xl sm:text-3xl font-black text-indigo-400">3 Langs</div>
            <div className="text-xs text-slate-400 font-semibold mt-1">English, Hindi & Marathi</div>
          </div>
        </div>
      </section>

      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="text-center mb-12">
          <h2 className="text-xs font-black uppercase tracking-widest text-emerald-400 mb-2">
            Integrated Ecosystem
          </h2>
          <h3 className="text-2xl sm:text-4xl font-black text-white">
            Choose Your Specialized Portal
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          
          <div className="group relative bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-emerald-950/30 p-8 rounded-3xl border border-emerald-900/50 hover:border-emerald-500/70 transition-all duration-300 shadow-xl flex flex-col justify-between">
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-3xl border border-emerald-500/40 group-hover:scale-110 transition-transform">
                🌾
              </div>
              <h4 className="text-2xl font-black text-white">Livestock Farmer Portal</h4>
              <p className="text-sm text-slate-400 leading-relaxed">
                Report sick cattle, sheep, goats, or buffaloes with 15 clinical symptom checkboxes, image lesion capture, and instant home care advisories in your local language.
              </p>
              
              <ul className="space-y-2.5 pt-2 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <span className="text-emerald-400 font-bold">✓</span>
                  <span>Instant AI disease prediction & urgency rating</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-emerald-400 font-bold">✓</span>
                  <span>Digital Herd Registry with tag IDs & vaccination logs</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-emerald-400 font-bold">✓</span>
                  <span>Automatic GPS dispatch to local veterinary dispensary</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-800/80">
              <button
                onClick={handleEnterFarmer}
                className="w-full py-3.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm transition shadow-lg shadow-emerald-950 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isAuthenticated && !isVet ? "Open Farmer Health Portal" : "Launch Farmer Health App"}</span>
                <span>→</span>
              </button>
            </div>
          </div>

          <div className="group relative bg-gradient-to-br from-slate-900/90 via-slate-900/70 to-cyan-950/30 p-8 rounded-3xl border border-cyan-900/50 hover:border-cyan-500/70 transition-all duration-300 shadow-xl flex flex-col justify-between">
            <div className="space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-3xl border border-cyan-500/40 group-hover:scale-110 transition-transform">
                🩺
              </div>
              <h4 className="text-2xl font-black text-white">Veterinary & Official Command</h4>
              <p className="text-sm text-slate-400 leading-relaxed">
                Surveillance command center for Livestock Development Officers to monitor real-time sector case registries, inspect GIS cluster buffers, and broadcast containment SMS.
              </p>
              
              <ul className="space-y-2.5 pt-2 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <span className="text-cyan-400 font-bold">✓</span>
                  <span>Interactive Leaflet Satellite GIS with 5km/10km hotspot rings</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-cyan-400 font-bold">✓</span>
                  <span>Clinical workflow: Sample collection, lab confirmation, notes</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-cyan-400 font-bold">✓</span>
                  <span>One-click SMS advisories & containment alert broadcasting</span>
                </li>
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-800/80">
              <button
                onClick={handleEnterVet}
                className="w-full py-3.5 px-6 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-sm transition shadow-lg shadow-cyan-950 flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>{isAuthenticated && isVet ? "Launch Vet Command Dashboard" : "Enter Veterinary Command"}</span>
                <span>→</span>
              </button>
            </div>
          </div>

        </div>
      </section>

      <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full border-t border-slate-800/60">
        <div className="text-center mb-12">
          <h2 className="text-xs font-black uppercase tracking-widest text-cyan-400 mb-2">
            Technological Architecture
          </h2>
          <h3 className="text-2xl sm:text-3xl font-black text-white">
            End-to-End Disease Surveillance Pipeline
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-3">
            <span className="text-2xl">🧠</span>
            <h4 className="text-base font-bold text-white">Dual ML & Clinical Triage</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Random Forest classifier combined with expert veterinary heuristics, analyzing pathognomonic lesions and multi-day onset histories.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-3">
            <span className="text-2xl">📡</span>
            <h4 className="text-base font-bold text-white">PostGIS Spatial Clustering</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Automated spatial clustering detecting 3+ cases within 10km zones, flagging active outbreak vectors before transmission accelerates.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-900/60 border border-slate-800/80 space-y-3">
            <span className="text-2xl">📲</span>
            <h4 className="text-base font-bold text-white">Offline SMS Dispatch</h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              Low-bandwidth fallback protocols ensuring remote rural farmers receive urgent veterinary advisories even without internet connectivity.
            </p>
          </div>
        </div>
      </section>

      <footer className="mt-auto border-t border-slate-800/80 py-8 px-4 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="text-lg">🛡️</span>
            <span className="font-bold text-slate-300">PashuRaksha (पशुरक्षा)</span>
            <span>— AI Livestock Health & Epidemic Radar</span>
          </div>
          <div>
            Built for Smart India Hackathon & National Digital Livestock Mission
          </div>
        </div>
      </footer>

    </div>
  );
}
