import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import PashuRakshaLogo from './PashuRakshaLogo';

export default function Navbar({ onToggleSidebar, collapsed }) {
  const { lang, changeLanguage } = useLanguage();
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isVetRoute = ['/dashboard', '/map', '/cases', '/outbreaks', '/herds'].some(p => location.pathname.startsWith(p));

  // Determine current page title for Vet breadcrumb
  const getPageTitle = () => {
    if (location.pathname.startsWith('/dashboard')) return 'Command Console';
    if (location.pathname.startsWith('/map')) return 'Geospatial Surveillance Map';
    if (location.pathname.startsWith('/cases/') && location.pathname.length > 7) return 'Case Clinical Dossier';
    if (location.pathname.startsWith('/cases')) return 'Case Registry & Triage';
    if (location.pathname.startsWith('/outbreaks')) return 'Outbreak Containment Records';
    if (location.pathname.startsWith('/herds')) return 'Sentinel Herd Registry';
    return 'Command Console';
  };

  // 1. SLIM TOPBAR FOR VET ROUTES (Matching Deployed Vercel)
  if (isVetRoute) {
    return (
      <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between shadow-2xs z-30 select-none">
        
        {/* Left: Breadcrumb Navigation */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center gap-2 text-xs truncate">
            <Link to="/dashboard" className="font-semibold text-slate-500 hover:text-slate-800 transition">
              PashuRaksha
            </Link>
            <span className="text-slate-300">/</span>
            <span className="font-bold text-slate-900 truncate">
              {getPageTitle()}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium text-[11px] ml-1">
              <span>📍</span> {user?.district ? `${user.district} Sector` : 'Pune Sector'}
            </span>
          </div>
        </div>

        {/* Right: Pipeline Status + Officer + Sign Out */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          
          {/* Status Badge */}
          <div className="hidden lg:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Surveillance Pipeline Online</span>
            <span className="font-mono text-[10px] text-emerald-600 border-l border-emerald-200 pl-1.5">14ms</span>
          </div>

          {/* Officer Tag */}
          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-700 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
            <span className="w-5 h-5 rounded-full bg-[#081C30] text-white font-bold text-[9px] flex items-center justify-center">
              {user?.name ? user.name.replace(/^(dr\.|dr)\s+/i, '').charAt(0) : 'V'}
            </span>
            <span className="font-semibold truncate max-w-[140px]">
              {user?.name || 'Dr. Rajesh Kulkarni'}
            </span>
          </div>

          {/* Sign Out Button */}
          <button
            type="button"
            onClick={handleLogout}
            title="Sign Out"
            className="px-3 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-300 hover:border-rose-300 text-slate-700 hover:text-rose-700 transition cursor-pointer text-xs font-bold flex items-center gap-1.5 shadow-2xs"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>

      </header>
    );
  }

  // 2. PUBLIC / LANDING HEADER (Matching Deployed Vercel)
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-2xs select-none">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-18">
          
          {/* Left: PashuRaksha Logo & Title */}
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3 group min-w-0">
            <PashuRakshaLogo className="w-8 h-8 text-emerald-600 transition-transform group-hover:scale-105" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                  PashuRaksha
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-mono font-bold">
                  AI SURVEILLANCE
                </span>
              </div>
              <div className="text-[11px] text-slate-500 font-medium truncate hidden sm:block">
                National Epizootic Surveillance Network
              </div>
            </div>
          </Link>

          {/* Center: Public Navigation Links */}
          <nav className="hidden md:flex items-center space-x-6 text-xs font-semibold text-slate-600">
            <Link to="/" className="hover:text-emerald-700 transition">
              Overview
            </Link>
            <Link to="/login?role=vet" className="hover:text-emerald-700 transition">
              Surveillance Network
            </Link>
            <Link to="/contact" className="hover:text-emerald-700 transition flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
              <span>1962 Telephony</span>
            </Link>
            <Link to="/terms" className="hover:text-emerald-700 transition">
              Resources & Help
            </Link>
          </nav>

          {/* Right: Language + Action Buttons */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            
            {/* Language Selector */}
            <div className="relative flex items-center">
              <select
                aria-label="Select Language"
                value={lang}
                onChange={(e) => changeLanguage(e.target.value)}
                className="text-xs font-bold py-1.5 pl-2.5 pr-6 rounded-lg border border-slate-300 bg-white text-slate-700 focus:outline-none transition cursor-pointer appearance-none shadow-2xs"
              >
                <option value="en">English</option>
                <option value="hi">हिंदी</option>
                <option value="mr">मराठी</option>
              </select>
              <span className="absolute right-2 pointer-events-none text-[9px] text-slate-400">▼</span>
            </div>

            {/* Report Sickness Button */}
            <Link
              to="/report"
              className="hidden sm:inline-flex items-center px-3.5 py-1.5 rounded-full border border-emerald-600/40 text-emerald-700 hover:bg-emerald-50 text-xs font-bold transition shadow-2xs"
            >
              Report Sickness
            </Link>

            {/* Official Sign In Button */}
            <Link
              to="/login?role=vet"
              className="inline-flex items-center px-4 py-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white text-xs font-black transition shadow-xs cursor-pointer"
            >
              Official Sign In
            </Link>

          </div>

        </div>
      </div>
    </header>
  );
}
