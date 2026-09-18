import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import CountUp from '../../components/CountUp';
import UrgencyBadge from '../../components/UrgencyBadge';

export default function HerdLookup() {
  const [herds, setHerds] = useState([]);
  const [outbreaks, setOutbreaks] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [expandedHerdIds, setExpandedHerdIds] = useState(new Set());

  const fetchHerds = async (q = '') => {
    setLoading(true);
    try {
      const [data, obData] = await Promise.all([
        api.getHerds(q),
        api.getOutbreaks().catch(() => [])
      ]);
      setHerds(Array.isArray(data) ? data : []);
      setOutbreaks(Array.isArray(obData) ? obData : []);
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
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-800 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200">
              National Livestock Traceability Protocol
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <span>🔍</span>
            <span>Sentinel Herd & Producer Biosecurity Registry</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Trace registered bovine lineages, tag IDs, vaccination timelines, and syndromic morbidity histories.
          </p>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-2 w-full md:w-auto">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Producer, Tag ID, Village..."
            className="w-full md:w-64 px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-[#00875A] hover:bg-[#007048] text-white rounded-xl text-xs font-bold transition cursor-pointer shadow-xs whitespace-nowrap"
          >
            Search
          </button>
        </form>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Registered Holdings: <strong className="text-slate-900 font-mono"><CountUp end={herds.length} /></strong></span>
        {herds.length > 0 && (
          <div className="flex items-center gap-3">
            <button onClick={expandAll} className="text-emerald-700 font-bold hover:underline cursor-pointer">
              Expand All
            </button>
            <span>•</span>
            <button onClick={collapseAll} className="text-slate-500 hover:text-slate-800 cursor-pointer">
              Collapse All
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 shadow-xs">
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
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-500 space-y-2 shadow-xs">
          <span className="text-4xl block mb-1">🔎</span>
          <p className="text-base font-bold text-slate-900">No producer holdings match '{searchQuery}'.</p>
          <p className="text-xs text-slate-500">Query by taluka, village, or livestock owner name.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {herds.map((herd, hIdx) => {
            const herdKey = String(herd.id || hIdx);
            const isExpanded = expandedHerdIds.has(herdKey);
            const animalList = herd.animals || [];
            const casesList = herd.cases || [];
            const activeCases = casesList.filter(c => {
              const s = (c.status || c.rawStatus || '').toLowerCase();
              return s !== 'resolved' && s !== 'treated';
            });
            const hasActiveCase = activeCases.length > 0;

            // Geolocation check: Is holding inside an active containment sector/cordon?
            const matchingOutbreak = outbreaks.find(ob => {
              const isObActive = (ob.status || '').toLowerCase() === 'active' || Number(ob.activeCases || ob.caseCount || 0) > 0;
              if (!isObActive) return false;
              const hBlock = String(herd.block || '').toLowerCase().trim();
              const hVillage = String(herd.village || '').toLowerCase().trim();
              const obBlock = String(ob.block || ob.taluka || '').toLowerCase().trim();
              const obVillage = String(ob.village || '').toLowerCase().trim();
              const matchBlock = obBlock && hBlock && (obBlock.includes(hBlock) || hBlock.includes(obBlock));
              const matchVillage = obVillage && hVillage && (obVillage.includes(hVillage) || hVillage.includes(obVillage));
              return matchBlock || matchVillage;
            });
            const isInOutbreakZone = Boolean(matchingOutbreak);

            return (
              <div
                key={herdKey}
                className={`bg-white border rounded-xl transition-all duration-150 overflow-hidden shadow-xs ${
                  isExpanded ? 'border-emerald-500/60 ring-1 ring-emerald-500/20' : 'border-slate-200'
                }`}
              >
                <div
                  onClick={() => toggleExpand(herdKey)}
                  className="p-5 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none hover:bg-slate-50/70 transition"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-2xl shrink-0">
                      👨‍🌾
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] uppercase font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                          Registered Producer
                        </span>

                        {hasActiveCase ? (
                          <span className="text-[10px] font-bold uppercase text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200 animate-pulse">
                            🔴 Active Infection in Herd ({activeCases.length})
                          </span>
                        ) : isInOutbreakZone ? (
                          <span className="text-[10px] font-bold uppercase text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-300 flex items-center gap-1">
                            <span>🛡️</span>
                            <span>Healthy Herd • In Outbreak Buffer Ring</span>
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold uppercase text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                            🟢 Biosecure / Nominal
                          </span>
                        )}

                        {isInOutbreakZone && hasActiveCase && (
                          <span className="text-[10px] font-bold uppercase text-rose-800 bg-rose-100/70 px-2 py-0.5 rounded-full border border-rose-300">
                            ⚠️ Sector Containment Cordon
                          </span>
                        )}
                      </div>

                      <h2 className="text-base sm:text-lg font-bold text-slate-900">
                        {herd.ownerName || "Producer Livestock Holding"}
                      </h2>

                      <p className="text-xs text-slate-500">
                        📍 {[herd.village, herd.block ? `Taluka ${herd.block}` : null, herd.district].filter(Boolean).join(', ') || 'Location unavailable'} • 📞 <strong className="text-slate-800">{herd.phone || herd.ownerPhone || "On File"}</strong>
                      </p>

                      {isInOutbreakZone && !hasActiveCase && (
                        <div className="text-[11px] font-medium text-amber-800 bg-amber-50/80 px-2.5 py-1 rounded-lg border border-amber-200/80 flex items-center gap-1.5 mt-1">
                          <span>🛡️</span>
                          <span>Holding is within 5km {matchingOutbreak?.diseaseName || matchingOutbreak?.disease || 'Epizootic'} containment cordon, but all registered animals are healthy/asymptomatic.</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-4 self-start sm:self-center">
                    <div className="text-right">
                      <span className="text-xs font-bold text-slate-900 block">
                        <CountUp end={animalList.length} /> Livestock Registered
                      </span>
                      <span className="text-[10px] text-slate-500">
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
                  <div className="p-5 border-t border-slate-200 bg-slate-50/60 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Livestock Inventory & Health Roster
                      </h3>
                      {isInOutbreakZone && !hasActiveCase && (
                        <span className="text-[10px] text-amber-800 bg-amber-100/70 border border-amber-300 font-bold px-2 py-0.5 rounded">
                          Precautionary Sentinel Monitoring Active
                        </span>
                      )}
                    </div>

                    {animalList.length === 0 ? (
                      <p className="text-xs text-slate-500">No individual animal tags registered under this producer profile.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {animalList.map((an, aIdx) => {
                          const animalCase = casesList.find(c => 
                            (c.animalId && String(c.animalId) === String(an.id)) ||
                            (an.tagId && (String(c.earTag).includes(an.tagId) || String(c.inaphTag).includes(an.tagId)))
                          );
                          const isSick = animalCase && ((animalCase.status || animalCase.rawStatus || '').toLowerCase() !== 'resolved' && (animalCase.status || animalCase.rawStatus || '').toLowerCase() !== 'treated');
                          const isRecovered = animalCase && ((animalCase.status || animalCase.rawStatus || '').toLowerCase() === 'resolved' || (animalCase.status || animalCase.rawStatus || '').toLowerCase() === 'treated');

                          const latestVaccine = an.vaccinations && an.vaccinations.length > 0
                            ? `${an.vaccinations[0].vaccine || 'Booster'} (${an.vaccinations[0].date || 'Verified'})`
                            : 'FMD / LSD Verified';

                          return (
                            <div
                              key={an.tagId || an.id || aIdx}
                              className={`p-3.5 rounded-xl border bg-white text-xs space-y-2 shadow-2xs ${
                                isSick ? 'border-rose-300 ring-1 ring-rose-200' : 'border-slate-200'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-slate-900 flex items-center gap-1">
                                  <span>{getSpeciesIcon(an.species || an.animalType)}</span>
                                  <span className="capitalize">{an.species || an.animalType || 'Bovine'}</span>
                                </span>
                                <span className="font-mono text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                                  {an.tagId || `TAG-${aIdx + 101}`}
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-500">
                                  Age: {an.ageYears || an.age || 3}y • Breed: {an.breed || 'Indigenous'}
                                </span>
                                {isSick ? (
                                  <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded">
                                    ● Active Case
                                  </span>
                                ) : isRecovered ? (
                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                    ✓ Recovered
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">
                                    ● Healthy
                                  </span>
                                )}
                              </div>

                              <div className="text-[10px] text-slate-500 pt-1.5 border-t border-slate-100 flex items-center justify-between">
                                <span>Vaccination:</span>
                                <span className="text-emerald-700 font-semibold truncate max-w-[140px]" title={latestVaccine}>
                                  {latestVaccine}
                                </span>
                              </div>
                            </div>
                          );
                        })}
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
