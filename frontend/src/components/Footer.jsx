import React from 'react';
import { Link } from 'react-router-dom';
import PashuRakshaLogo from './PashuRakshaLogo';

export default function Footer() {
  return (
    <footer className="mt-auto border-t border-emerald-900/20 dark:border-emerald-500/10 bg-slate-50/80 dark:bg-[#061A14]/90 backdrop-blur-md text-slate-600 dark:text-slate-400 text-xs py-8 px-4 sm:px-8 transition-colors duration-200">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
        
        {/* Column 1: Institutional Authority */}
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <PashuRakshaLogo className="w-8 h-8 drop-shadow-sm shrink-0" />
            <div>
              <span className="font-bold text-slate-900 dark:text-slate-100 text-sm tracking-tight block">
                PashuRaksha
              </span>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium block">
                Epidemiological Surveillance Network
              </span>
            </div>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            Automated syndromic early-warning, differential diagnostic decision support, and geospatial quarantine orchestration platform.
          </p>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-700 dark:text-emerald-300 font-mono">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Node Status: Nominal (Active Mesh)</span>
          </div>
        </div>

        {/* Column 2: Operational Command */}
        <div className="space-y-2.5">
          <h4 className="font-semibold text-slate-900 dark:text-slate-200 text-xs uppercase tracking-wider">
            Operational Command
          </h4>
          <ul className="space-y-1.5 text-[11px]">
            <li>
              <Link to="/map" className="hover:text-emerald-600 dark:hover:text-emerald-300 transition flex items-center gap-1.5">
                <span>🗺️</span> Geospatial Surveillance Map
              </Link>
            </li>
            <li>
              <Link to="/cases" className="hover:text-emerald-600 dark:hover:text-emerald-300 transition flex items-center gap-1.5">
                <span>📑</span> Epizootic Case Registry
              </Link>
            </li>
            <li>
              <Link to="/outbreaks" className="hover:text-emerald-600 dark:hover:text-emerald-300 transition flex items-center gap-1.5">
                <span>⚠️</span> Containment Zone Dispatch
              </Link>
            </li>
            <li>
              <Link to="/herds" className="hover:text-emerald-600 dark:hover:text-emerald-300 transition flex items-center gap-1.5">
                <span>🔍</span> Sentinel Herd Lookup
              </Link>
            </li>
            <li>
              <Link to="/report" className="hover:text-emerald-600 dark:hover:text-emerald-300 transition flex items-center gap-1.5">
                <span>📱</span> Producer Field Telemetry Intake
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 3: Statutory & Institutional Guidelines */}
        <div className="space-y-2.5">
          <h4 className="font-semibold text-slate-900 dark:text-slate-200 text-xs uppercase tracking-wider">
            Governance & Standards
          </h4>
          <ul className="space-y-1.5 text-[11px]">
            <li>
              <Link to="/terms" className="hover:text-emerald-600 dark:hover:text-emerald-300 transition">
                Statutory Terms & VCI Act 1984
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:text-emerald-600 dark:hover:text-emerald-300 transition">
                Data Protection & Privacy Policy (DPDP 2023)
              </Link>
            </li>
            <li>
              <Link to="/map" className="hover:text-emerald-600 dark:hover:text-emerald-300 transition">
                Geospatial Containment Architecture
              </Link>
            </li>
            <li>
              <Link to="/cases" className="hover:text-emerald-600 dark:hover:text-emerald-300 transition">
                Differential Clinical Protocols
              </Link>
            </li>
          </ul>
        </div>

        {/* Column 4: Emergency Assistance & Grievance */}
        <div className="space-y-3">
          <h4 className="font-semibold text-slate-900 dark:text-slate-200 text-xs uppercase tracking-wider">
            Emergency Epizootic Helpline
          </h4>
          <div className="p-3 rounded-xl bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-300">
                National Toll-Free 24x7
              </span>
              <span className="text-[10px] font-bold text-red-600 dark:text-red-400 animate-pulse">EMERGENCY</span>
            </div>
            <a
              href="tel:1962"
              className="block text-lg font-black text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 transition"
            >
              📞 1962 <span className="text-xs font-medium text-slate-500 dark:text-slate-400">(Pashu Sanjeevani)</span>
            </a>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
              Immediate dispatch for suspected Foot & Mouth Disease (FMD), Lumpy Skin Disease (LSD), or Avian Influenza outbreaks.
            </p>
          </div>
          <Link
            to="/contact"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            Veterinary Officer Grievance & Technical Desk →
          </Link>
        </div>

      </div>

      <div className="max-w-7xl mx-auto pt-6 border-t border-slate-200 dark:border-emerald-900/30 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-slate-500 dark:text-slate-500">
        <div className="flex items-center gap-2">
          <span>© 2026 PashuRaksha Epizootic Surveillance Platform.</span>
          <span>•</span>
          <span>Krishi Bhawan, New Delhi / District Veterinary Polyclinics</span>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/terms" className="hover:text-slate-700 dark:hover:text-slate-300 transition">Terms</Link>
          <Link to="/privacy" className="hover:text-slate-700 dark:hover:text-slate-300 transition">Privacy</Link>
          <Link to="/contact" className="hover:text-slate-700 dark:hover:text-slate-300 transition">Contact</Link>
          <span>Security Protocol: TLS 1.3 / AES-256</span>
        </div>
      </div>
    </footer>
  );
}
