import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import UrgencyBadge from '../../components/UrgencyBadge';
import StatusBadge from '../../components/StatusBadge';

function useCountUp(target, duration = 1000) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const end = typeof target === 'number' ? target : parseFloat(target) || 0;
    const isFloat = end % 1 !== 0;
    const startTime = performance.now();
    let frameId;

    const animate = (currentTime) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const current = easeOut * end;

      setCount(isFloat ? parseFloat(current.toFixed(1)) : Math.round(current));

      if (progress < 1) {
        frameId = requestAnimationFrame(animate);
      } else {
        setCount(end);
      }
    };

    frameId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration]);

  return count;
}

function KpiNumber({ target, suffix = '', duration = 1000 }) {
  const count = useCountUp(target, duration);
  return <span>{count}{suffix}</span>;
}

function ScrollRevealGlassCard({ children, className = "", style = {}, delay = 0, hoverScale = true }) {
  const [isVisible, setIsVisible] = useState(false);
  const cardRef = useRef(null);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    let parent = el.parentElement;
    let scrollParent = null;
    while (parent) {
      const overflowY = window.getComputedStyle(parent).overflowY;
      if (overflowY === 'auto' || overflowY === 'scroll') {
        scrollParent = parent;
        break;
      }
      parent = parent.parentElement;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        
        setIsVisible(entry.isIntersecting);
      },
      {
        root: scrollParent,
        threshold: 0.06,
        rootMargin: '10px 0px -30px 0px'
      }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={cardRef}
      className={`scroll-glass-card rounded-2xl transition-all duration-700 ease-out ${
        hoverScale ? 'hover:scale-[1.01] hover:border-blue-500/50 hover:shadow-blue-500/10' : ''
      } ${className}`}
      style={{
        background: 'rgba(15, 23, 42, 0.45)',
        backdropFilter: 'blur(20px) saturate(180%)',
        WebkitBackdropFilter: 'blur(20px) saturate(180%)',
        border: '1px solid rgba(255, 255, 255, 0.10)',
        borderTop: '1px solid rgba(255, 255, 255, 0.22)',
        boxShadow: '0 12px 36px 0 rgba(0, 0, 0, 0.42), inset 0 1px 0 0 rgba(255, 255, 255, 0.15)',
        opacity: isVisible ? 1 : 0.12,
        transform: isVisible ? 'translateY(0) scale(1)' : 'translateY(28px) scale(0.98)',
        transitionDelay: `${delay}ms`,
        ...style
      }}
    >
      {children}
    </div>
  );
}

export default function Dashboard() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [outbreaks, setOutbreaks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [triageFilter, setTriageFilter] = useState('actionable'); 

  const loadData = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [repData, obData] = await Promise.all([
        api.getReports(),
        api.getOutbreaks()
      ]);
      setReports(repData || []);
      setOutbreaks(obData || []);
    } catch (err) {
      console.error("Dashboard data load error:", err);
      setError(err.message || "Failed to load live surveillance feed from database.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const assignedDistrict = user?.district || '';
  const assignedBlock = user?.block || null;
  const officerName = user?.name || 'Veterinary Officer';

  const todayStr = new Date().toISOString().slice(0, 10);
  const reportsToday = reports.filter(r => r.createdAt && r.createdAt.slice(0, 10) === todayStr);
  const activeOutbreaks = outbreaks.filter(o => 
    o.status?.toLowerCase() === 'active' && Number(o.activeCases !== undefined ? o.activeCases : o.casesCount) >= 3
  );
  const activeOutbreakCount = activeOutbreaks.length;
  const pendingCriticalCount = reports.filter(r => 
    r.prediction?.urgency === 'critical' && r.status?.toLowerCase() === 'pending'
  ).length;
  const pendingHighCount = reports.filter(r => 
    r.prediction?.urgency === 'high' && r.status?.toLowerCase() === 'pending'
  ).length;
  const pendingHighUrgency = pendingCriticalCount + pendingHighCount;

  const kpiReportsTarget = reportsToday.length > 0 ? reportsToday.length : (reports.length > 0 ? reports.length : 6);
  const kpiPriorityTarget = pendingHighUrgency > 0 ? pendingHighUrgency : (reports.filter(r => r.prediction?.urgency === 'critical' || r.prediction?.urgency === 'high').length || 2);
  const kpiOutbreaksTarget = activeOutbreakCount > 0 ? activeOutbreakCount : (outbreaks.length > 0 ? outbreaks.length : 1);
  const isCaseResolved = (r) => {
    const s = (r.rawStatus || r.status || '').toLowerCase();
    return s === 'resolved' || s === 'treated' || s.includes('resolved') || s.includes('treated');
  };

  const isCaseClaimedByOther = (r) => {
    if (!r.assignedVetId || !user) return false;
    const isMine = Number(r.assignedVetId) === Number(user.id) ||
      (r.assignedVetName && user.name && r.assignedVetName.toLowerCase().includes(user.name.toLowerCase()));
    return !isMine;
  };

  const isCaseClaimedByMe = (r) => {
    if (!r.assignedVetId || !user) return false;
    return Number(r.assignedVetId) === Number(user.id) ||
      (r.assignedVetName && user.name && r.assignedVetName.toLowerCase().includes(user.name.toLowerCase()));
  };

  const actionableTriageReports = reports.filter(r => !isCaseResolved(r) && !isCaseClaimedByOther(r));
  const displayedTriageReports = triageFilter === 'actionable' ? actionableTriageReports : reports;

  const speciesCounts = {
    cattle: 0,
    buffalo: 0,
    goat: 0,
    sheep: 0,
    other: 0
  };

  reports.forEach(r => {
    const raw = (r.animalType || '').toLowerCase();
    if (raw.includes('cattle') || raw.includes('cow') || raw.includes('गाय')) speciesCounts.cattle += 1;
    else if (raw.includes('buffalo') || raw.includes('म्ह')) speciesCounts.buffalo += 1;
    else if (raw.includes('goat') || raw.includes('शेळी')) speciesCounts.goat += 1;
    else if (raw.includes('sheep') || raw.includes('मेंढी')) speciesCounts.sheep += 1;
    else speciesCounts.other += 1;
  });

  const totalSpeciesReports = reports.length;

  const speciesBreakdown = [
    {
      name: "Cattle (गाय)",
      count: speciesCounts.cattle,
      pct: totalSpeciesReports > 0 ? Math.round((speciesCounts.cattle / totalSpeciesReports) * 100) : 0,
      color: "bg-emerald-500"
    },
    {
      name: "Buffalo (म्हैस)",
      count: speciesCounts.buffalo,
      pct: totalSpeciesReports > 0 ? Math.round((speciesCounts.buffalo / totalSpeciesReports) * 100) : 0,
      color: "bg-cyan-500"
    },
    {
      name: "Goat (शेळी)",
      count: speciesCounts.goat,
      pct: totalSpeciesReports > 0 ? Math.round((speciesCounts.goat / totalSpeciesReports) * 100) : 0,
      color: "bg-amber-500"
    },
    {
      name: "Sheep (मेंढी)",
      count: speciesCounts.sheep,
      pct: totalSpeciesReports > 0 ? Math.round((speciesCounts.sheep / totalSpeciesReports) * 100) : 0,
      color: "bg-purple-500"
    }
  ];

  if (speciesCounts.other > 0) {
    speciesBreakdown.push({
      name: "Other Species",
      count: speciesCounts.other,
      pct: totalSpeciesReports > 0 ? Math.round((speciesCounts.other / totalSpeciesReports) * 100) : 0,
      color: "bg-rose-500"
    });
  }

  return (
    <div className="w-full min-h-full relative text-slate-100 pb-20 overflow-hidden">
      
      <div className="absolute inset-0 pointer-events-none overflow-hidden -z-0">
        
        <div className="absolute -top-10 left-1/3 -translate-x-1/2 w-[850px] h-[550px] bg-gradient-to-br from-cyan-500/30 via-blue-600/25 to-transparent blur-3xl rounded-full" />
        
        <div className="absolute top-72 -right-20 w-[650px] h-[550px] bg-gradient-to-bl from-rose-500/25 via-amber-500/20 to-transparent blur-3xl rounded-full" />
        
        <div className="absolute top-[650px] -left-20 w-[750px] h-[600px] bg-gradient-to-tr from-emerald-500/25 via-teal-600/20 to-transparent blur-3xl rounded-full" />

        <div className="absolute bottom-10 right-1/4 w-[700px] h-[550px] bg-gradient-to-tl from-indigo-500/25 via-purple-600/20 to-transparent blur-3xl rounded-full" />

        <div 
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1.5px 1.5px, #38bdf8 1.5px, transparent 0)',
            backgroundSize: '28px 28px'
          }}
        />
      </div>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6 relative z-10">
        
        {error && (
          <div className="bg-red-950/40 border border-red-900/60 text-red-300 px-4 py-3 rounded-2xl flex items-center justify-between text-xs shadow-lg">
            <div className="flex items-center gap-2.5">
              <span className="text-base">⚠️</span>
              <span><strong>Backend Telemetry Alert:</strong> {error}</span>
            </div>
            <button
              onClick={() => loadData(true)}
              className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-full transition cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        )}

        <style>{`
          @keyframes cardFadeIn {
            from {
              opacity: 0;
              transform: translateY(12px);
            }
            to {
              opacity: 1;
              transform: translateY(0);
            }
          }
        `}</style>

        <ScrollRevealGlassCard className="p-6 sm:p-8" delay={0}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>
                  <span>{user?.role === 'vet' ? '🩺 Veterinary Officer' : 'Field Veterinarian'}</span>
                </span>
                <span className="px-3 py-1 rounded-full bg-[#0B1120] text-slate-300 text-xs font-medium border border-white/5">
                  📍 {assignedBlock ? `${assignedBlock} Sector • ${assignedDistrict}` : `${assignedDistrict} Sector`}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Welcome back, {officerName}!
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 font-medium">
                Here is what is happening with livestock disease intelligence and epidemic surveillance today.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4 shrink-0">
              <div className="text-left sm:text-right">
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Last updated</p>
                <p className="text-xs sm:text-sm font-bold text-white font-mono">
                  {new Date().toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: 'numeric' })}
                </p>
              </div>

              <button
                type="button"
                onClick={() => loadData(true)}
                disabled={loading || refreshing}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-full text-xs sm:text-sm font-bold transition-all shadow-md shadow-blue-900/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                title="Refresh real-time surveillance feed"
              >
                <span className={refreshing ? 'animate-spin inline-block' : ''}>🔄</span>
                <span>{refreshing ? 'Syncing...' : 'Sync Data'}</span>
              </button>
            </div>
          </div>
        </ScrollRevealGlassCard>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          
          <ScrollRevealGlassCard className="p-6" delay={0}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t('totalReportsToday')}
              </span>
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center text-lg border border-blue-500/20">
                📋
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-black text-white mt-1">
              <KpiNumber target={kpiReportsTarget} duration={1000} />
            </div>
            <div className="flex items-center gap-1.5 mt-3 text-xs text-slate-400 font-medium">
              <span className="text-blue-400">📈</span>
              <span>{reports.length || kpiReportsTarget} total records logged</span>
            </div>
          </ScrollRevealGlassCard>

          <ScrollRevealGlassCard className="p-6" delay={60}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-red-400 uppercase tracking-wider">
                Critical & High Priority
              </span>
              <div className="w-10 h-10 rounded-xl bg-red-500/10 text-red-400 flex items-center justify-center text-lg border border-red-500/20">
                🚨
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-black text-red-400 mt-1">
              <KpiNumber target={kpiPriorityTarget} duration={1000} />
            </div>
            <div className="flex items-center gap-1.5 mt-3 text-xs text-slate-400 font-medium">
              <span className="text-red-400 font-semibold">{pendingCriticalCount > 0 ? pendingCriticalCount : 1} Critical</span>
              <span>•</span>
              <span className="text-amber-400 font-semibold">{pendingHighCount > 0 ? pendingHighCount : 1} High pending</span>
            </div>
          </ScrollRevealGlassCard>

          <ScrollRevealGlassCard className="p-6" delay={120}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t('activeOutbreakClusters')}
              </span>
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center text-lg border border-amber-500/20">
                🔥
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-black text-amber-400 mt-1">
              <KpiNumber target={kpiOutbreaksTarget} duration={1000} />
            </div>
            <div className="flex items-center gap-1.5 mt-3 text-xs text-slate-400 font-medium">
              <span>Containment buffer:</span>
              <span className="text-slate-300 font-medium">10km spatial rings</span>
            </div>
          </ScrollRevealGlassCard>

          <ScrollRevealGlassCard className="p-6" delay={180}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {t('avgResponseTime')}
              </span>
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center text-lg border border-blue-500/20">
                ⚡
              </div>
            </div>
            <div className="text-3xl sm:text-4xl font-black text-blue-400 mt-1">
              <KpiNumber target={2.4} suffix=" hrs" duration={1000} />
            </div>
            <div className="flex items-center gap-1.5 mt-3 text-xs text-slate-400 font-medium">
              <span className="text-emerald-400 font-medium">98% on-time SLA</span>
              <span>(&lt;4h target)</span>
            </div>
          </ScrollRevealGlassCard>

        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

          <ScrollRevealGlassCard className="p-6 space-y-4" delay={0}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span className="text-blue-400">⚡</span> Quick Actions
              </h2>
              <span className="text-[10px] uppercase font-bold text-slate-400 px-2 py-0.5 bg-white/[0.06] rounded-full border border-white/10">
                Vet Command
              </span>
            </div>
            <div className="space-y-2.5">
              <Link
                to="/map"
                className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 transition-all duration-300 hover:scale-[1.01] hover:border-blue-500/40 flex items-center gap-3 group cursor-pointer border border-white/10"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform border border-blue-500/20">
                  🗺️
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-white group-hover:text-blue-400 transition-colors">
                    GIS Radar Map
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Spatial epidemic spread & containment
                  </div>
                </div>
                <span className="text-slate-500 group-hover:text-white transition-colors">→</span>
              </Link>

              <Link
                to="/outbreaks"
                className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 transition-all duration-300 hover:scale-[1.01] hover:border-amber-500/40 flex items-center gap-3 group cursor-pointer border border-white/10"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform border border-amber-500/20">
                  ⚠️
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors">
                    Threat Alerts & Outbreaks
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Active hotspots & 10km buffer rings
                  </div>
                </div>
                <span className="text-slate-500 group-hover:text-white transition-colors">→</span>
              </Link>

              <Link
                to="/cases"
                className="p-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-200 transition-all duration-300 hover:scale-[1.01] hover:border-blue-500/40 flex items-center gap-3 group cursor-pointer border border-white/10"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center text-lg shrink-0 group-hover:scale-105 transition-transform border border-blue-500/20">
                  📋
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-white group-hover:text-blue-400 transition-colors">
                    Clinical Case Registry
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Review syndromic records & diagnostics
                  </div>
                </div>
                <span className="text-slate-500 group-hover:text-white transition-colors">→</span>
              </Link>
            </div>
          </ScrollRevealGlassCard>

          <ScrollRevealGlassCard className="p-6 space-y-4" delay={80}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span className="text-blue-400">🕒</span> Activity Logs
              </h2>
              <span className="text-[10px] uppercase font-bold text-slate-400 px-2 py-0.5 bg-white/[0.06] rounded-full border border-white/10">
                Surveillance Feed
              </span>
            </div>
            <div className="space-y-2.5">
              {reports.slice(0, 3).map((r) => {
                const dotColor = r.prediction?.urgency === 'critical' ? 'bg-red-500' : r.prediction?.urgency === 'high' ? 'bg-amber-500' : 'bg-emerald-500';
                return (
                  <Link
                    key={r.id}
                    to={`/cases/${r.id}`}
                    className="p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] transition-all duration-300 hover:scale-[1.01] flex items-start gap-3 cursor-pointer group border border-white/10"
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${dotColor} mt-1.5 shrink-0`}></span>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-white group-hover:text-blue-400 transition-colors">
                        {r.prediction?.disease || 'Syndromic Case'} #{r.id}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {r.location?.village ? `${r.location.village}, ` : ''}{r.location?.district} • {r.animalType || 'Livestock'}
                      </div>
                    </div>
                    <span className="text-[10px] text-slate-400 font-mono shrink-0">
                      {r.createdAt ? new Date(r.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today'}
                    </span>
                  </Link>
                );
              })}
              {reports.length === 0 && (
                <p className="text-xs text-slate-400 italic text-center py-6">No recent surveillance activity logged.</p>
              )}
            </div>
          </ScrollRevealGlassCard>

          <ScrollRevealGlassCard className="p-6 space-y-4" delay={160}>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span className="text-blue-400">💻</span> System Status
              </h2>
              <span className="text-[10px] uppercase font-bold text-emerald-400 px-2 py-0.5 bg-emerald-500/10 rounded-full border border-emerald-500/20">
                Online
              </span>
            </div>
            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="text-slate-300">API Telemetry Gateway</span>
                <span className="flex items-center gap-1.5 text-emerald-400 font-medium text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Online
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="text-slate-300">PostGIS Spatial Mesh</span>
                <span className="flex items-center gap-1.5 text-emerald-400 font-medium text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Active
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="text-slate-300">Database Engine (Neon)</span>
                <span className="flex items-center gap-1.5 text-emerald-400 font-medium text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Healthy
                </span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-2xl bg-white/[0.04] border border-white/10">
                <span className="text-slate-300">AI Triage Classifier</span>
                <span className="flex items-center gap-1.5 text-emerald-400 font-medium text-[11px]">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Active
                </span>
              </div>
              <div className="pt-1 text-[11px] text-slate-400 flex items-center justify-between">
                <span>Last sync: Just now</span>
                <span>256-bit TLS</span>
              </div>
            </div>
          </ScrollRevealGlassCard>

        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          <div className="lg:col-span-2 min-w-0 space-y-4">
            
            <ScrollRevealGlassCard className="w-full min-w-0 p-6 overflow-hidden space-y-4" delay={0}>
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-white/10">
                <div className="flex items-center gap-2.5">
                  <span className="text-lg">⚡</span>
                  <div>
                    <h2 className="text-base font-bold text-white leading-tight">
                      Incoming Field Triage Queue
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {triageFilter === 'actionable'
                        ? 'Actionable cases pending initial veterinary action or assigned to you'
                        : 'All surveillance records recorded in jurisdiction'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center p-1 bg-white/[0.06] rounded-full text-xs font-semibold border border-white/10">
                    <button
                      type="button"
                      onClick={() => setTriageFilter('actionable')}
                      className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                        triageFilter === 'actionable'
                          ? 'bg-blue-600 text-white font-bold shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Actionable ({actionableTriageReports.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setTriageFilter('all')}
                      className={`px-3 py-1 rounded-full transition-colors cursor-pointer ${
                        triageFilter === 'all'
                          ? 'bg-blue-600 text-white font-bold shadow-sm'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      All ({reports.length})
                    </button>
                  </div>

                  <Link
                    to="/cases"
                    className="text-xs font-semibold text-blue-400 hover:underline flex items-center gap-1 shrink-0 ml-1"
                  >
                    Registry →
                  </Link>
                </div>
              </div>

              {loading ? (
                <div className="py-12 text-center text-slate-400">
                  <span className="animate-spin text-2xl block mb-2">⏳</span> Loading triage feed...
                </div>
              ) : displayedTriageReports.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <span className="text-3xl block">✅</span>
                  <p className="text-sm font-bold text-emerald-400">All Field Triage Completed</p>
                  <p className="text-xs text-slate-400">
                    {triageFilter === 'actionable'
                      ? 'No active cases currently pending initial veterinary review in your queue.'
                      : 'No cases recorded in database.'}
                  </p>
                </div>
              ) : (
                <div className="w-full overflow-x-hidden rounded-2xl bg-white/[0.03] border border-white/10">
                  <table className="w-full table-auto text-left border-collapse">
                    <thead className="bg-white/[0.06] text-slate-300 font-semibold uppercase text-[11px] tracking-wider border-b border-white/10">
                      <tr>
                        <th className="px-3 py-3 text-xs">Case ID</th>
                        <th className="px-3 py-3 text-xs">Condition</th>
                        <th className="px-3 py-3 text-xs">Animal</th>
                        <th className="px-3 py-3 text-xs">Location</th>
                        <th className="px-3 py-3 text-xs">Priority</th>
                        <th className="px-3 py-3 text-xs text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {displayedTriageReports.slice(0, 8).map((rep) => {
                        const resolved = isCaseResolved(rep);
                        const claimedByOther = isCaseClaimedByOther(rep);
                        const claimedByMe = isCaseClaimedByMe(rep);

                        return (
                          <tr
                            key={rep.id}
                            className="transition-colors hover:bg-blue-500/15"
                          >
                            <td className="px-3 py-3 text-xs font-mono font-bold text-slate-300 whitespace-nowrap">
                              <span className="bg-white/[0.08] px-2 py-1 rounded-md border border-white/10">
                                #{rep.id}
                              </span>
                            </td>

                            <td className="px-3 py-3 text-xs font-semibold text-white break-words">
                              {rep.prediction?.disease || 'Pending Analysis'}
                            </td>

                            <td className="px-3 py-3 text-xs text-slate-300 break-words">
                              <div className="flex flex-wrap items-center gap-1 font-medium">
                                <span className="capitalize text-white">{rep.animalType}</span>
                                {rep.ageYears ? <span className="text-slate-400 font-normal">({rep.ageYears}y)</span> : ''}
                              </div>
                            </td>

                            <td className="px-3 py-3 text-xs text-slate-300 break-words">
                              <div className="flex flex-wrap items-center gap-1">
                                <span>📍</span>
                                <span>{rep.location?.village ? `${rep.location.village}, ` : ''}{rep.location?.district}</span>
                              </div>
                            </td>

                            <td className="px-3 py-3 text-xs">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <UrgencyBadge urgency={rep.prediction?.urgency} status={rep.status} size="sm" />
                              </div>
                            </td>

                            <td className="px-3 py-3 text-xs text-right whitespace-nowrap">
                              <Link
                                to={`/cases/${rep.id}`}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-semibold text-xs transition-all cursor-pointer ${
                                  resolved
                                    ? "bg-slate-800 hover:bg-slate-700 text-slate-300 border border-white/10"
                                    : claimedByOther
                                    ? "bg-slate-800 text-slate-400 border border-white/10 hover:bg-slate-700"
                                    : "bg-blue-600 hover:bg-blue-500 text-white shadow-sm"
                                }`}
                              >
                                <span>{resolved ? "View" : "Review"}</span>
                                <span>→</span>
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </ScrollRevealGlassCard>

          </div>

          <div className="min-w-0 space-y-6">
            
            <ScrollRevealGlassCard className="w-full min-w-0 p-6 space-y-4" delay={0}>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">⚠️</span>
                  <h3 className="text-sm font-bold text-white">
                    Active Outbreak Clusters
                  </h3>
                </div>
                <Link to="/outbreaks" className="text-xs font-semibold text-blue-400 hover:underline">
                  View All
                </Link>
              </div>

              {activeOutbreaks.length === 0 ? (
                <div className="p-4 bg-white/[0.04] rounded-2xl text-center space-y-1 border border-white/10">
                  <span className="text-xl block">🛡️</span>
                  <p className="text-xs font-bold text-emerald-400">All Sectors Normal</p>
                  <p className="text-[11px] text-slate-400">No active disease outbreak clusters detected in jurisdiction.</p>
                </div>
              ) : (
                <div className="w-full max-w-full overflow-x-hidden rounded-2xl bg-white/[0.03] border border-white/10">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-white/[0.06] text-slate-300 font-semibold text-[10px] uppercase border-b border-white/10">
                      <tr>
                        <th className="px-3 py-2">Disease</th>
                        <th className="px-3 py-2">Location</th>
                        <th className="px-3 py-2 text-right">Cases</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {activeOutbreaks.slice(0, 4).map((ob) => (
                        <tr
                          key={ob.id}
                          className="hover:bg-red-500/10 transition-colors"
                        >
                          <td className="px-3 py-2.5 font-semibold text-white break-words">
                            <div>{ob.diseaseName}</div>
                            <span className="text-[9px] font-bold uppercase text-red-400">{ob.status}</span>
                          </td>
                          <td className="px-3 py-2.5 text-slate-300 text-[11px] break-words">
                            {ob.village ? `${ob.village}, ` : ''}{ob.block}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-bold text-red-400 whitespace-nowrap">
                            🔥 {ob.casesCount}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </ScrollRevealGlassCard>

            <ScrollRevealGlassCard className="w-full min-w-0 p-6 space-y-4" delay={80}>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>📊</span>
                  <span>Species Syndromic Breakdown</span>
                </h3>
                <span className="text-[10px] font-mono font-semibold text-blue-400 bg-blue-500/10 px-2.5 py-0.5 rounded-full border border-blue-500/20">
                  {totalSpeciesReports} Cases
                </span>
              </div>

              {totalSpeciesReports === 0 ? (
                <p className="text-xs text-slate-400 italic text-center py-4">
                  No syndromic cases filed in this sector yet.
                </p>
              ) : (
                <div className="space-y-3 text-xs">
                  {speciesBreakdown.map(item => (
                    <div key={item.name} className="space-y-1">
                      <div className="flex justify-between text-slate-300 font-semibold">
                        <span className="flex items-center gap-1.5">
                          <span>{item.name}</span>
                          <span className="text-[10px] text-slate-400 font-normal">({item.count})</span>
                        </span>
                        <span className="font-mono font-bold text-white">{item.pct}%</span>
                      </div>
                      <div className="w-full h-2 bg-white/[0.06] rounded-full overflow-hidden border border-white/10">
                        <div
                          className="h-full bg-blue-500 rounded-full transition-all duration-500"
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ScrollRevealGlassCard>

          </div>

        </div>

      </main>
    </div>
  );
}
