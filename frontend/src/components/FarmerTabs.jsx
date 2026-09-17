import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import PashuRakshaLogo from './PashuRakshaLogo';

export default function FarmerTabs({ title = "PashuRaksha" }) {
  const { lang, changeLanguage, setLang } = useLanguage();
  const location = useLocation();

  const handleSelectLanguage = (newLang) => {
    if (changeLanguage) changeLanguage(newLang);
    else if (setLang) setLang(newLang);
  };

  const desktopLinks = [
    { to: "/report", labelEn: "Report Sickness", labelMr: "आजार नोंदवा", key: "report" },
    { to: "/my-herd", labelEn: "My Herd", labelMr: "माझी जनावरे", key: "herd" },
    { to: "/my-reports", labelEn: "Past Reports", labelMr: "मागील अहवाल", key: "reports" }
  ];

  return (
    <header className="w-full bg-white border-b border-slate-200">
      {/* 1. PashuRaksha Brand Header Container */}
      <div className="max-w-md md:max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
        {/* Left: PashuRaksha Emblem & Title */}
        <div className="flex items-center gap-2.5">
          <PashuRakshaLogo className="w-9 h-9 shrink-0 drop-shadow-xs" />
          <div className="leading-tight">
            <h1 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-1.5">
              <span>PashuRaksha</span>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                पशुरक्षा
              </span>
            </h1>
            <p className="text-[10px] text-slate-500 font-medium">
              {lang === 'hi' ? 'पशु स्वास्थ्य एवं रोग निगरानी' : lang === 'mr' ? 'पशु आरोग्य व रोग पाळत प्रणाली' : 'Livestock Health & Surveillance'}
            </p>
          </div>
        </div>

        {/* Right: Active Surveillance Pill */}
        <div className="flex items-center gap-1.5 bg-emerald-50 text-[#15803D] border border-emerald-200 px-2.5 py-1 rounded-full text-[10px] font-bold shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>{lang === 'hi' ? 'सक्रिय' : lang === 'mr' ? 'सक्रिय' : 'Active'}</span>
        </div>
      </div>

      {/* 3. 24x7 Emergency Helpline Centered Pill */}
      <div className="max-w-md mx-auto px-4 pb-2.5 flex justify-center">
        <a
          href="tel:1962"
          className="w-full max-w-xs flex items-center justify-center gap-2.5 py-1.5 px-3 rounded-full border-2 border-[#DC2626] bg-white hover:bg-rose-50/50 transition-colors shadow-xs"
        >
          <div className="w-6 h-6 rounded-full bg-red-100 flex items-center justify-center text-[#DC2626] shrink-0">
            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
              <path d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2a1 1 0 011.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.24.2 2.45.57 3.57a1 1 0 01-.24 1.02l-2.21 2.2z" />
            </svg>
          </div>
          <div className="text-center leading-tight">
            <div className="text-[11px] font-medium text-[#DC2626]">
              24x7 Emergency Helpline
            </div>
            <div className="text-xs font-black text-[#DC2626] tracking-wide">
              Pashu Sanjeevani 1962
            </div>
          </div>
        </a>
      </div>

      {/* 4. Language Bar with Clean Direct Buttons */}
      <div className="max-w-md mx-auto px-4 py-2 flex items-center justify-between border-t border-slate-100">
        <span className="text-xs sm:text-sm font-bold text-slate-800">
          {lang === 'hi' ? 'भाषा' : lang === 'mr' ? 'भाषा' : 'Language'}
        </span>
        <div className="flex items-center gap-1.5">
          {[
            { id: 'en', label: 'English' },
            { id: 'hi', label: 'हिन्दी' },
            { id: 'mr', label: 'मराठी' }
          ].map(l => (
            <button
              key={l.id}
              type="button"
              onClick={() => handleSelectLanguage(l.id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                lang === l.id
                  ? 'bg-[#15803D] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* 5. Desktop Navigation Tabs (Visible on md+ screens only - Centered) */}
      <div className="hidden md:block border-t border-slate-200 bg-slate-50">
        <div className="max-w-4xl mx-auto px-4 flex items-center justify-center gap-8 h-12">
          {desktopLinks.map(link => {
            const isActive = location.pathname === link.to;
            return (
              <NavLink
                key={link.key}
                to={link.to}
                className={`text-sm font-bold border-b-2 py-3 px-3 transition cursor-pointer ${
                  isActive
                    ? 'border-[#15803D] text-[#15803D]'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {link.labelEn}
              </NavLink>
            );
          })}
        </div>
      </div>
    </header>
  );
}
