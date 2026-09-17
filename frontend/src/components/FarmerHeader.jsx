import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import PashuRakshaLogo from './PashuRakshaLogo';

export default function FarmerHeader({ showHerdStats = false, herdCount = 5, vaxRate = 80 }) {
  const { lang, setLang } = useLanguage();

  const toggleLanguage = () => {
    setLang(prev => (prev === 'hi' || prev === 'mr' ? 'en' : 'hi'));
  };

  return (
    <header className="bg-white border-b border-slate-200 text-[#111C2D]">
      {/* 1. PashuRaksha Branding Strip */}
      <div className="px-4 py-3 flex items-center justify-between gap-2.5">
        <PashuRakshaLogo className="w-9 h-9 shrink-0 drop-shadow-xs" />
        
        <div className="text-left flex-1 min-w-0">
          <h1 className="text-sm sm:text-base font-black text-slate-900 tracking-tight leading-snug flex items-center gap-1.5">
            <span>PashuRaksha</span>
            <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
              पशुरक्षा
            </span>
          </h1>
          <span className="text-[10px] font-medium text-slate-500 block leading-tight">
            Livestock Health & Disease Surveillance
          </span>
        </div>

        <div className="flex items-center gap-1 bg-emerald-50 text-[#15803D] border border-emerald-200 px-2 py-0.5 rounded-full text-[10px] font-bold">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>Online</span>
        </div>
      </div>

      {/* 3. 24x7 Emergency Helpline Pill */}
      <div className="px-4 py-1.5 flex justify-center">
        <a
          href="tel:1962"
          className="border-[1.5px] border-[#D32F2F] bg-white rounded-full py-1 px-4 flex items-center gap-2 shadow-xs hover:bg-red-50 transition active:scale-95"
        >
          <div className="w-6 h-6 rounded-full bg-[#D32F2F] flex items-center justify-center text-white shrink-0">
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor">
              <path d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/>
            </svg>
          </div>
          <div className="text-left leading-tight">
            <span className="text-[9px] text-gray-500 font-semibold block">24x7 Emergency Helpline</span>
            <span className="text-xs font-bold text-[#D32F2F] block">Pashu Sanjeevani 1962</span>
          </div>
        </a>
      </div>

      {/* 4. Language Selector Row */}
      <div className="px-4 py-2 flex items-center justify-between border-t border-[#EAE4D7]">
        <span className="text-sm font-bold text-[#111C2D]">Language</span>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-gray-700">English | हिन्दी</span>
          <button
            type="button"
            onClick={toggleLanguage}
            className={`w-10 h-5 flex items-center rounded-full p-0.5 transition duration-300 ${
              lang === 'hi' || lang === 'mr' ? 'bg-[#0D6938]' : 'bg-gray-300'
            }`}
            aria-label="Toggle language"
          >
            <div
              className={`bg-white w-4 h-4 rounded-full shadow-md transform transition duration-300 ${
                lang === 'hi' || lang === 'mr' ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* 5. Optional Herd Health Quick Status Card (Requested by user) */}
      {showHerdStats && (
        <div className="px-4 pb-2.5 pt-1">
          <Link
            to="/my-herd"
            className="bg-white rounded-xl border border-[#E2DDD2] p-2.5 shadow-xs flex items-center justify-between hover:border-emerald-500 transition group"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 text-[#0D6938] flex items-center justify-center font-bold text-sm border border-emerald-200 shrink-0">
                <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                  <path d="M19 8c-.6 0-1.2.2-1.7.5L15 6h-3l-2.3 2.5C9.2 8.2 8.6 8 8 8c-2.2 0-4 1.8-4 4v4c0 1.1.9 2 2 2h1l1 4h2l1-4h4l1 4h2l1-4h1c1.1 0 2-.9 2-2v-4c0-2.2-1.8-4-4-4zm-8 4c-.6 0-1-.4-1-1s.4-1 1-1 1 .4 1 1-.4 1-1 1zm6 0c-.6 0-1-.4-1-1s.4-1 1-1 1 .4 1 1-.4 1-1 1z"/>
                </svg>
              </div>
              <div className="text-left leading-tight">
                <div className="text-xs font-bold text-[#111C2D] flex items-center gap-1.5">
                  <span>My Herd: {herdCount} Livestock</span>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-semibold">
                    {vaxRate}% Vaccinated
                  </span>
                </div>
                <span className="text-[10px] text-gray-500">
                  Wagholi Dairy • National RFID Surveillance Active
                </span>
              </div>
            </div>
            <span className="text-gray-400 group-hover:text-[#0D6938] text-sm">➔</span>
          </Link>
        </div>
      )}
    </header>
  );
}
