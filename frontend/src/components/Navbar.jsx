import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import PashuRakshaLogo from './PashuRakshaLogo';

export default function Navbar({ darkMode = false, onToggleTheme = () => {} }) {
  const { lang, changeLanguage } = useLanguage();
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isVet = isAuthenticated && user?.role === 'vet';
  const isFarmer = isAuthenticated && user?.role === 'farmer';
  const isVetRoute = ['/dashboard', '/map', '/cases', '/outbreaks', '/herds'].some(p => location.pathname.startsWith(p));

  // Determine active vet page title for top bar breadcrumb
  const getVetPageTitle = () => {
    if (location.pathname.startsWith('/dashboard')) return 'Command Console';
    if (location.pathname.startsWith('/map')) return 'Geospatial Surveillance Map';
    if (location.pathname.startsWith('/cases/')) return 'Clinical Case Dossier';
    if (location.pathname.startsWith('/cases')) return 'Case Registry & Triage';
    if (location.pathname.startsWith('/outbreaks')) return 'Epizootic Outbreak Alerts';
    if (location.pathname.startsWith('/herds')) return 'Livestock Herd Registry';
    return 'Veterinary Authority';
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-[#061A14]/95 backdrop-blur-md border-b border-slate-200/80 dark:border-emerald-500/15 text-slate-800 dark:text-slate-100 transition-colors duration-200">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 relative">
          
          {/* Left: Brand Identity / Vet Breadcrumbs */}
          {isVetRoute && isVet ? (
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span className="hidden sm:inline">PashuRaksha</span>
                <span className="hidden sm:inline text-slate-300 dark:text-slate-600">/</span>
                <span className="font-extrabold text-slate-900 dark:text-white text-sm">
                  {getVetPageTitle()}
                </span>
              </div>
              {user?.district && (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 shrink-0">
                  📍 {user.district} Sector
                </span>
              )}
            </div>
          ) : (
            <Link
              to="/"
              className="flex items-center gap-3 group focus:outline-none select-none shrink-0"
            >
              <PashuRakshaLogo className="w-9 h-9 drop-shadow-md shrink-0" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-base sm:text-lg tracking-tight text-slate-900 dark:text-white group-hover:text-emerald-500 transition-colors">
                    PashuRaksha
                  </span>
                  <span className="hidden xl:inline-block text-[9px] font-bold uppercase px-2 py-0.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                    AI SURVEILLANCE
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 dark:text-emerald-400/70 font-medium hidden sm:block truncate leading-none mt-0.5">
                  National Epizootic Surveillance Network
                </p>
              </div>
            </Link>
          )}

          {/* Center: Industry Clean Navigation (Public & Farmer) */}
          {!isVetRoute && (
            <nav className="hidden md:flex items-center gap-6 lg:gap-8 absolute left-1/2 -translate-x-1/2">
              <Link
                to="/"
                className={`text-xs font-semibold transition-colors ${
                  location.pathname === '/' && !location.hash
                    ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-white'
                }`}
              >
                Overview
              </Link>
              <a
                href="/#surveillance-network"
                onClick={(e) => {
                  if (location.pathname === '/') {
                    e.preventDefault();
                    document.getElementById('surveillance-network')?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-white transition-colors cursor-pointer"
              >
                Surveillance Network
              </a>
              <a
                href="tel:1962"
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-red-500 transition-colors flex items-center gap-1.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                <span>1962 Telephony</span>
              </a>
              <Link
                to="/contact"
                className={`text-xs font-semibold transition-colors ${
                  location.pathname === '/contact'
                    ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                    : 'text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-white'
                }`}
              >
                Resources & Help
              </Link>
            </nav>
          )}

          {/* Center (Vet Route): Live Telemetry Pill */}
          {isVetRoute && isVet && (
            <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Surveillance Pipeline Online</span>
              <span className="text-[10px] font-mono text-emerald-600/70 dark:text-emerald-400/70 border-l border-emerald-500/30 pl-2">
                14ms
              </span>
            </div>
          )}

          {/* Right: Hotline, Language, Theme, & Authentication CTAs */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">


            {/* Language Selector */}
            <div className="relative flex items-center">
              <select
                aria-label="Select Language"
                value={lang}
                onChange={(e) => changeLanguage(e.target.value)}
                className="text-xs font-semibold py-1.5 pl-2.5 pr-6 rounded-full border border-slate-200 dark:border-emerald-500/20 bg-white dark:bg-[#0B251D] text-slate-700 dark:text-slate-200 focus:outline-none hover:border-emerald-500/40 transition cursor-pointer appearance-none shadow-xs"
              >
                <option value="mr">मराठी</option>
                <option value="en">EN</option>
                <option value="hi">हिंदी</option>
              </select>
              <span className="absolute right-2 pointer-events-none text-[9px] text-slate-400">▼</span>
            </div>

            {/* Theme Toggle Button */}
            <button
              onClick={onToggleTheme}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-8 h-8 rounded-full border border-slate-200 dark:border-emerald-500/20 bg-white dark:bg-[#0B251D] text-slate-700 dark:text-amber-400 hover:scale-105 transition flex items-center justify-center text-sm cursor-pointer shadow-xs"
            >
              {darkMode ? '☀️' : '🌙'}
            </button>

            {/* CTAs */}
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                {!isVetRoute && isFarmer && (
                  <Link
                    to="/report"
                    className="px-3.5 py-1.5 rounded-full text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-950/30 transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <span>+ Report Sickness</span>
                  </Link>
                )}
                <button
                  onClick={handleLogout}
                  title="Sign out of current session"
                  className="px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-slate-200 dark:border-emerald-500/20 transition cursor-pointer flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  <span>Sign Out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/report"
                  className="hidden sm:inline-flex px-3.5 py-1.5 rounded-full text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 transition"
                >
                  Report Sickness
                </Link>
                <Link
                  to="/login"
                  className="px-4 py-1.5 rounded-full text-xs font-bold text-white bg-[#FF6B4A] hover:bg-[#ff5530] shadow-md shadow-orange-950/30 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>Official Sign In</span>
                </Link>
              </div>
            )}

          </div>

        </div>
      </div>
    </header>
  );
}
