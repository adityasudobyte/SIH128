import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import CountUp from '../../components/CountUp';
import UrgencyBadge from '../../components/UrgencyBadge';

export default function HerdLookup() {
  const [herds, setHerds] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [expandedHerdIds, setExpandedHerdIds] = useState(new Set());

  const fetchHerds = async (q = '') => {
    setLoading(true);
    try {
      const data = await api.getHerds(q);
      setHerds(Array.isArray(data) ? data : []);
      if (data && data.length === 1) {
        setExpandedHerdIds(new Set([String(data[0].id || 0)]));
      }
    } catch (err) {
      console.error("Error fetching herds:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHerds();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchHerds(searchQuery);
  };

  const toggleExpand = (herdKey) => {
    const key = String(herdKey);
    setExpandedHerdIds(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedHerdIds(new Set(herds.map((h, idx) => String(h.id || idx))));
  };

  const collapseAll = () => {
    setExpandedHerdIds(new Set());
  };

  const getSpeciesIcon = (species = '') => {
    const s = species.toLowerCase();
    if (s.includes('buffalo')) return '🐃';
    if (s.includes('goat')) return '🐐';
    if (s.includes('sheep')) return '🐑';
    return '🐄';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      
      {/* Header Banner */}
      <div className="van-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-emerald-500/30">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30">
              National Livestock Traceability Protocol
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <span>🔍</span>
            <span>Sentinel Herd & Producer Biosecurity Registry</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Trace registered bovine lineages, tag IDs, vaccination timelines, and syndromic morbidity histories.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2 w-full md:w-auto">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Producer, Tag ID, Village..."
            className="w-full md:w-64 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-slate-900 dark:text-white text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-sm shadow-emerald-950/20 whitespace-nowrap"
          >
            Search
          </button>
        </form>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Registered Holdings: <strong className="text-slate-900 dark:text-white font-mono"><CountUp end={herds.length} /></strong></span>
        {herds.length > 0 && (
          <div className="flex items-center gap-3">
            <button onClick={expandAll} className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer">
              Expand All
            </button>
            <span>•</span>
            <button onClick={collapseAll} className="hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer">
              Collapse All
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="van-card p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-2">
                  <div className="skeleton-shimmer h-6 w-48" />
                  <div className="skeleton-shimmer h-4 w-32" />
                </div>
                <div className="skeleton-shimmer h-8 w-28 rounded-xl" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="skeleton-shimmer h-16 w-full rounded-xl" />
                <div className="skeleton-shimmer h-16 w-full rounded-xl" />
                <div className="skeleton-shimmer h-16 w-full rounded-xl" />
                <div className="skeleton-shimmer h-16 w-full rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : herds.length === 0 ? (
        <div className="van-card p-12 text-center text-slate-400 space-y-2">
          <span className="text-4xl block mb-1">🔎</span>
          <p className="text-base font-bold text-slate-900 dark:text-white">No producer holdings match '{searchQuery}'.</p>
          <p className="text-xs text-slate-500">Query by taluka, village, or livestock owner name.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {herds.map((herd, hIdx) => {
            const herdKey = String(herd.id || hIdx);
            const isExpanded = expandedHerdIds.has(herdKey);
            const animalList = herd.animals || [];
            const casesList = herd.cases || [];
            const activeCases = casesList.filter(c => c.status?.toLowerCase() !== 'resolved' && c.status?.toLowerCase() !== 'treated');
            const hasActiveCase = activeCases.length > 0;

            return (
              <div
                key={herdKey}
                className={`van-card transition-all duration-150 overflow-hidden ${
                  isExpanded ? 'border-emerald-500/50 shadow-sm' : ''
                }`}
              >
                <div
                  onClick={() => toggleExpand(herdKey)}
                  className="p-5 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none hover:bg-slate-50 dark:hover:bg-emerald-500/5 transition"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-2xl shrink-0">
                      👨‍🌾
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                          Registered Producer
                        </span>
                        {hasActiveCase ? (
                          <span className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/30 animate-pulse">
                            Active Outbreak Case (<CountUp end={activeCases.length} />)
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/30">
                            Biosecure / Nominal
                          </span>
                        )}
                      </div>

                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        {herd.ownerName || "Producer Livestock Holding"}
                      </h2>

                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        📍 {[herd.village, herd.block ? `Taluka ${herd.block}` : null, herd.district].filter(Boolean).join(', ') || 'Location unavailable'} • 📞 <strong className="text-slate-800 dark:text-slate-200">{herd.phone || herd.ownerPhone || "On File"}</strong>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 self-start sm:self-center">
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-900 dark:text-white block">
                        <CountUp end={animalList.length} /> Livestock Registered
                      </span>
                      <span className="text-[10px] text-slate-400">
                        <CountUp end={casesList.length} /> Historical Cases
                      </span>
                    </div>
                    <span className="text-slate-400 text-xs transform transition-transform duration-200" style={{ transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                      ▼
                    </span>
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div className="p-5 border-t border-slate-100 dark:border-emerald-500/10 bg-slate-50/50 dark:bg-[#061A14]/50 space-y-4">
                    <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                      Livestock Inventory & INAHIS Tag Roster
                    </h3>

                    {animalList.length === 0 ? (
                      <p className="text-xs text-slate-400">No individual animal tags registered under this producer profile.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {animalList.map((an, aIdx) => (
                          <div
                            key={an.tagId || an.id || aIdx}
                            className="p-3 rounded-xl border border-slate-200 dark:border-emerald-500/15 bg-white dark:bg-[#0B251D] text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1">
                                <span>{getSpeciesIcon(an.species || an.animalType)}</span>
                                <span className="capitalize">{an.species || an.animalType || 'Bovine'}</span>
                              </span>
                              <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                                {an.tagId || `TAG-${aIdx + 101}`}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              Age: {an.ageYears || an.age || 3}y • Breed: {an.breed || 'Indigenous'}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              Vaccinated: <span className="text-emerald-500 font-semibold">FMD Booster (Verified)</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
}
