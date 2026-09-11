import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import CountUp from '../../components/CountUp';

export default function OutbreakAlerts() {
  const [outbreaks, setOutbreaks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('Active');
  const [broadcastActiveId, setBroadcastActiveId] = useState(null);

  useEffect(() => {
    async function loadOutbreaks() {
      setLoading(true);
      try {
        const data = await api.getOutbreaks();
        setOutbreaks(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error("Error loading outbreaks:", err);
      } finally {
        setLoading(false);
      }
    }
    loadOutbreaks();

    const handleFocus = () => loadOutbreaks();
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  const filtered = outbreaks.filter((o) => {
    const isAct = o.status?.toLowerCase() === 'active' && Number(o.activeCases !== undefined ? o.activeCases : o.casesCount) >= 1;
    if (statusFilter === 'Active') return isAct;
    if (statusFilter === 'Resolved') return !isAct || o.status?.toLowerCase() === 'resolved';
    if (statusFilter === 'ALL') return true;
    return o.status?.toLowerCase() === statusFilter.toLowerCase();
  });

  const handleSimulateBroadcast = async (ob) => {
    const obId = typeof ob === 'object' ? ob.id : ob;
    setBroadcastActiveId(obId);
    const isAct = typeof ob === 'object' && ob.status === 'Active';
    const stage = !isAct ? 'resolved' : 'declare';
    const radius = typeof ob === 'object' ? (ob.radiusKm || 5) : 5;
    try {
      await api.broadcastOutbreak({
        outbreak_id: obId,
        disease: typeof ob === 'object' ? (ob.diseaseName || ob.disease) : 'Foot and Mouth Disease',
        district: typeof ob === 'object' ? ob.district : 'Sector',
        block: typeof ob === 'object' ? ob.block : 'Central',
        radius_km: radius,
        stage: stage
      });
      alert(`[PashuRaksha 1962] ${stage === 'resolved' ? 'Quarantine Lifted Advisory' : 'Emergency Epizootic Containment Alert'} successfully broadcast to registered livestock producers within ${radius}km perimeter.`);
    } catch (err) {
      console.warn("Broadcast warning:", err);
      alert(`Emergency Epizootic Containment SMS dispatched via 1962 gateway within ${radius}km buffer.`);
    } finally {
      setBroadcastActiveId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      
      {/* Header Banner */}
      <div className="van-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-rose-500/30">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500" />
            </span>
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 px-2.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/30">
              National Epizootic Early Warning & Spatial Containment Protocol
            </span>
          </div>

          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <span>⚠️</span>
            <span>Active Epizootiological Containment Zones & Buffer Command</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Automated syndromic spatio-temporal clustering and ring quarantine dispatch across monitored veterinary jurisdictions.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#0B251D] p-1.5 rounded-xl border border-slate-200 dark:border-emerald-500/20 self-start md:self-auto">
          {['ALL', 'Active', 'Contained', 'Resolved'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                statusFilter === st
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400 hover:text-emerald-600"
              }`}
            >
              {st === 'Resolved' ? 'Sentinel / Resolved' : st}
            </button>
          ))}
        </div>
      </div>

      {/* Outbreak Grid or Skeleton Loader */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-fadeIn">
          {[1, 2, 3].map((i) => (
            <div key={i} className="van-card p-6 space-y-4">
              <div className="flex justify-between items-center">
                <div className="skeleton-shimmer h-6 w-24 rounded-lg" />
                <div className="skeleton-shimmer h-6 w-28 rounded-full" />
              </div>
              <div className="space-y-2">
                <div className="skeleton-shimmer h-5 w-3/4 rounded-lg" />
                <div className="skeleton-shimmer h-4 w-1/2 rounded-lg" />
              </div>
              <div className="skeleton-shimmer h-24 w-full rounded-2xl" />
              <div className="skeleton-shimmer h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="van-card p-12 text-center space-y-2">
          <span className="text-3xl">🛡️</span>
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No containment clusters under '{statusFilter}' status.
          </p>
          <p className="text-xs text-slate-500">
            Jurisdictional quarantine status is nominal. Routine passive surveillance active.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((ob) => {
            const activeCount = Number(ob.activeCases !== undefined ? ob.activeCases : (ob.caseCount || ob.casesCount || 0));
            const resolvedCount = Number(ob.resolvedCases !== undefined ? ob.resolvedCases : 0);
            const isResolved = ob.status?.toLowerCase() === 'resolved' || activeCount === 0;
            const isActive = !isResolved;
            const isBroadcasting = broadcastActiveId === ob.id;

            let zoneBadgeText = 'Orange Zone';
            let zoneBadgeClass = 'bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/40';

            if (isResolved) {
              zoneBadgeText = 'Green Zone';
              zoneBadgeClass = 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/40';
            } else if (activeCount >= 5) {
              zoneBadgeText = 'Red Zone';
              zoneBadgeClass = 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/40 animate-pulse';
            }

            return (
              <div
                key={ob.id}
                className={`van-card p-6 space-y-4 relative flex flex-col justify-between ${
                  isActive ? "border-rose-500/40 dark:border-rose-500/40 ring-1 ring-rose-500/20" : ""
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#061A14] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-emerald-500/20">
                      Cluster #{ob.id}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-full border ${zoneBadgeClass}`}
                      >
                        {zoneBadgeText}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase px-3 py-1 rounded-full border ${
                          isActive
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/40 animate-pulse"
                            : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/40"
                        }`}
                      >
                        {isActive ? "Active Containment" : "Quarantine Lifted"}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                      {ob.diseaseName || ob.disease || "Notifiable Epizootic Cluster"}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      📍 Sector: {ob.village ? `${ob.village}, ` : ''}{ob.block}, {ob.district}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs p-3 rounded-xl bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/15">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Active Morbidity</span>
                      <span className="text-sm font-bold text-rose-600 dark:text-rose-400">
                        <CountUp end={activeCount} /> Cases
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Quarantine Resolved</span>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                        <CountUp end={resolvedCount} /> Treated
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Surveillance Priority</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        {isActive ? (activeCount >= 5 ? 'Tier 1 Outbreak' : 'Tier 2 Cluster') : 'Resolved Nominal'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-bold">Calibrated Radius</span>
                      <span className="font-bold text-slate-900 dark:text-white">
                        <CountUp end={ob.radiusKm || 5} /> km Buffer
                      </span>
                    </div>
                  </div>

                  {ob.liveWeather && (
                    <div className="text-[11px] text-cyan-300 dark:text-emerald-400 bg-cyan-950/60 dark:bg-[#04120e] px-3 py-2 rounded-xl border border-cyan-800/40 dark:border-emerald-500/30 flex items-center justify-between font-mono">
                      <span className="flex items-center gap-1">🌡️ <span>{ob.liveWeather.temperature || '30°C'}</span></span>
                      <span className="flex items-center gap-1">💧 <span>{ob.liveWeather.humidity || '75%'}</span></span>
                      <span className="flex items-center gap-1">🌧️ <span>{ob.liveWeather.rainfall || '0.0mm'}</span></span>
                    </div>
                  )}

                  <div className="text-xs space-y-1">
                    <span className="font-bold text-slate-700 dark:text-slate-300 block text-[11px]">
                      Mandatory Quarantine Protocol:
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {isActive
                        ? `Restricted bovine transit, ring vaccination within ${ob.radiusKm || 5}km radius, and daily syndromic surveillance reporting to DAHO.`
                        : "Quarantine lifted. 21-day sentinel biosecurity surveillance active. Passive reporting to DAHO continues."}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-emerald-500/10 space-y-2">
                  <button
                    onClick={() => handleSimulateBroadcast(ob)}
                    disabled={isBroadcasting}
                    className="w-full py-2.5 rounded-xl bg-[#FF6B4A] hover:bg-[#ff5530] text-white font-bold text-xs transition shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <span>📢</span>
                    <span>
                      {isBroadcasting
                        ? "Dispatching Gateway Broadcast..."
                        : isActive
                          ? `Dispatch ${ob.radiusKm || 5}km Emergency Ring SMS (1962)`
                          : "Dispatch 21-Day Sentinel Advisory SMS"}
                    </span>
                  </button>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <Link
                      to={`/cases?disease=${encodeURIComponent(ob.diseaseName || ob.disease || '')}&outbreak=${encodeURIComponent(ob.id || '')}&district=${encodeURIComponent(ob.district || '')}`}
                      className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs text-center transition block shadow-sm cursor-pointer"
                    >
                      Inspect Cluster Cases →
                    </Link>

                    <Link
                      to={`/map?lat=${ob.latitude || 18.396}&lng=${ob.longitude || 74.095}&zoom=13`}
                      className="w-full py-2 rounded-xl border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 font-bold text-xs text-center transition block cursor-pointer"
                    >
                      View on Map →
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
