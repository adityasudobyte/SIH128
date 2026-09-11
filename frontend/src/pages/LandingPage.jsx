import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function LandingPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isVet } = useAuth();

  return (
    <div className="w-full text-slate-800 dark:text-slate-100 transition-colors duration-200">
      
      {/* HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-14 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          
          {/* Left Hero Column */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Tag Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-400">
              <span>🌱</span> Next-Gen Epizootic Surveillance Platform
            </div>

            {/* Main Headline */}
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white leading-[1.15]">
              Empowering <span className="text-emerald-600 dark:text-emerald-400">Veterinary Authorities</span> & Livestock Producers Through Technology
            </h1>

            {/* Professional Subheading */}
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              An AI-powered <strong className="text-emerald-700 dark:text-emerald-300">WebGIS</strong> platform connecting individual-animal clinical assessment with population-level surveillance, automated geospatial outbreak containment rings, and rapid emergency biosecurity response.
            </p>

            {/* Pill Buttons Group */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/login?role=vet"
                className="shining-window-btn px-6 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs transition shadow-lg flex items-center gap-2 cursor-pointer border-emerald-400"
              >
                <span>🛡️</span>
                <span>Official Officer Login</span>
                <span className="text-[11px]">→</span>
              </Link>
              <Link
                to="/report"
                className="px-5 py-2.5 rounded-full border border-emerald-600/40 dark:border-emerald-400/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 font-bold text-xs transition flex items-center gap-1.5"
              >
                <span>📋</span> Report Morbidity
              </Link>
              <Link
                to="/dashboard"
                className="px-5 py-2.5 rounded-full border border-emerald-600/40 dark:border-emerald-400/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 font-bold text-xs transition flex items-center gap-1.5"
              >
                <span>✦</span> Decision Support (DSS)
              </Link>
            </div>

            {/* 3 Metric Pills Row */}
            <div className="grid grid-cols-3 gap-3 pt-3">
              <div className="van-card p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="text-emerald-500">📄</span> Morbidity Cases
                </div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                  68
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  telemetry records
                </div>
              </div>

              <div className="van-card p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="text-cyan-500">🛡️</span> Containment Rings
                </div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                  5
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  active buffer zones
                </div>
              </div>

              <div className="van-card p-3.5 space-y-1">
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                  <span className="text-purple-500">📡</span> AI Differentials
                </div>
                <div className="text-xl font-extrabold text-slate-900 dark:text-white">
                  52
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  multimodal scores
                </div>
              </div>
            </div>

            {/* Problem Background Card */}
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/5 dark:bg-amber-500/10 border border-amber-500/20 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400">
                <span>🛡️</span> Problem Background & Epizootic Challenge
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Scheduled livestock diseases like Lumpy Skin Disease (LSD) and Foot-and-Mouth Disease (FMD) cause devastating morbidity in rural farming communities. Traditional systems suffer from delayed paper logs, unverified syndromic declarations, and absence of automated geospatial ring containment broadcasting.
              </p>
            </div>

          </div>

          {/* Right Hero Column: Interactive Preview Cards */}
          <div className="lg:col-span-5 space-y-4">
            
            {/* Top Preview Card */}
            <div className="van-card p-6 space-y-4 border-emerald-500/30 shadow-md">
              <div className="flex items-center justify-center">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-2xl text-emerald-500">
                  🌿
                </div>
              </div>

              <div className="text-center space-y-1">
                <div className="text-[11px] text-slate-400 uppercase tracking-wider font-semibold">
                  Purandhar Sector, Maharashtra
                </div>
                <div className="text-2xl font-black text-slate-900 dark:text-white">
                  68 cases • 10 quarantined
                </div>
              </div>

              <div className="space-y-2 text-xs pt-2 border-t border-slate-100 dark:border-emerald-500/15">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400">AI Differential Confidence:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">88.4%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Active Containment Buffer:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">5.0 km</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Biosecurity Compliance:</span>
                  <span className="font-bold text-amber-500">Moderate</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600 dark:text-slate-400">Epidemiological Risk:</span>
                  <span className="font-bold text-rose-500">High Risk Sector</span>
                </div>
              </div>
            </div>

            {/* Stacked Sub-card 1 */}
            <div className="van-card p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-emerald-500 font-bold">📡</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Multimodal Lesion Screening
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Computer vision models calibrated on dermatological and mucosal reference sets for rapid syndromic differentiation.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono">
                  Vision TFLite
                </span>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono">
                  Clinical Random Forest
                </span>
              </div>
            </div>

            {/* Stacked Sub-card 2 */}
            <div className="van-card p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-blue-500 font-bold">🗄️</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  PostGIS Spatial Mesh & 1962 Gateway
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                PostgreSQL spatial cluster analysis, OpenStreetMap vector tiles, and automated containment broadcasts.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-mono">
                  PostGIS
                </span>
                <span className="px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-mono">
                  1962 Telephony
                </span>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* SECTION: 3-TIER OPERATIONAL ARCHITECTURE (SIH128 Problem Statement) */}
      <section id="surveillance-network" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-slate-200/60 dark:border-emerald-500/15">
        <div className="text-center space-y-2 mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider">
            Operational Architecture
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            Connecting Individual Animal Triage with Population-Level Surveillance
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
            A real-time, closed-loop epidemiological framework designed to detect livestock morbidity at the barnyard and contain contagion across the district.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          {/* Tier 1 */}
          <div className="van-card p-6 space-y-4 border-emerald-500/20 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-lg font-bold">
                01
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Barnyard Intake & Dual-AI Triage
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Smallholders and paraveterinarians capture photographic lesions and symptom checklists from the field. An on-device vision model and clinical random forest model perform instantaneous multimodal triage.
              </p>
            </div>
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-emerald-500/15 text-[11px]">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Computer Vision:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">FMD / LSD / Healthy</span>
              </div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Clinical Engine:</span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">Symptom Probability</span>
              </div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Advisory:</span>
                <span className="font-bold text-amber-600 dark:text-amber-400">Multilingual Guidance</span>
              </div>
            </div>
          </div>

          {/* Tier 2 */}
          <div className="van-card p-6 space-y-4 border-cyan-500/20 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 flex items-center justify-center text-lg font-bold">
                02
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Real-Time Geospatial Cluster Detection
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                PostGIS spatial density algorithms group incident reports within a spatial radius, factoring in live weather context (temperature & humidity) to model vector proliferation and compute early-warning outbreak indices.
              </p>
            </div>
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-emerald-500/15 text-[11px]">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Spatial Clustering:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">DBSCAN / PostGIS</span>
              </div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Weather Context:</span>
                <span className="font-mono font-bold text-cyan-600 dark:text-cyan-400">Open-Meteo Integration</span>
              </div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Zoning:</span>
                <span className="font-bold text-rose-500">Red / Orange / Yellow Buffer</span>
              </div>
            </div>
          </div>

          {/* Tier 3 */}
          <div className="van-card p-6 space-y-4 border-purple-500/20 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center text-lg font-bold">
                03
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Statutory Containment & Response
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Jurisdictional Veterinary Officers audit clinical reports, coordinate ring vaccination protocols, enforce movement restrictions, and dispatch automated containment alerts via the 1962 telephony gateway.
              </p>
            </div>
            <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-emerald-500/15 text-[11px]">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Authority Mode:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">Attending VO Verification</span>
              </div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>Biosecurity:</span>
                <span className="font-mono font-bold text-purple-600 dark:text-purple-400">Ring Vaccination Protocol</span>
              </div>
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                <span>SMS Broadcast:</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">Automated 1962 Alerts</span>
              </div>
            </div>
          </div>

        </div>
      </section>

      {/* SECTION: PLATFORM CORE CAPABILITIES */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-slate-200/60 dark:border-emerald-500/15">
        <div className="text-center space-y-2 mb-8">
          <div className="flex items-center justify-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <span>⚙️</span> Platform Core Capabilities
          </div>
          <div className="w-10 h-0.5 bg-emerald-500 mx-auto rounded-full" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          
          <div className="van-card p-6 space-y-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center text-lg">
              🗄️
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Storage & Spatial Database
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              PostgreSQL + PostGIS spatial geometry, secure encrypted media storage for photographic telemetry, and longitudinal epizootic case archives.
            </p>
            <div className="flex items-center gap-1.5 pt-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono">PostGIS</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-mono">TLS 1.3</span>
            </div>
          </div>

          <div className="van-card p-6 space-y-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center text-lg">
              🌐
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Vector Map & OpenStreetMap Mesh
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              OpenStreetMap tile server integration, zero-token watermark-free vector rendering, and dynamic centroid cluster generation.
            </p>
            <div className="flex items-center gap-1.5 pt-2">
              <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-mono">OSM Native</span>
              <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-600 dark:text-blue-400 text-[10px] font-mono">Leaflet</span>
            </div>
          </div>

          <div className="van-card p-6 space-y-3">
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center text-lg">
              ⚖️
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Decision Support & Containment Engine
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Syndromic differential rules, automated notification triggers, and verified SMS broadcast biosecurity security.
            </p>
            <div className="flex items-center gap-1.5 pt-2">
              <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 text-[10px] font-mono">Differential DSS</span>
              <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 text-[10px] font-mono">1962 SMS</span>
            </div>
          </div>

        </div>
      </section>

      {/* CALL TO ACTION BANNER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 mb-8">
        <div className="p-8 rounded-3xl bg-gradient-to-r from-emerald-900/40 via-teal-900/30 to-emerald-950/50 border border-emerald-500/30 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
          <div className="space-y-2 max-w-2xl">
            <h3 className="text-xl sm:text-2xl font-black text-white">
              Ready to Strengthen Rural Epizootic Biosecurity?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300">
              Veterinary Officers can sign in to inspect their jurisdictional cluster rings, while livestock producers can report morbidity instantly from any device.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
            <Link
              to="/report"
              className="px-6 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs transition shadow-lg"
            >
              Report Sickness Now
            </Link>
            <Link
              to="/login"
              className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/20 transition"
            >
              Veterinary Officer Login
            </Link>
          </div>
        </div>
      </section>

    </div>
  );
}
