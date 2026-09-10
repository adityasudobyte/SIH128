import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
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
      setHerds(data);
      
      if (data.length === 1) {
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
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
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
    <div className="min-h-screen pb-20">
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        
        <div className="bg-slate-900/85 backdrop-blur-xl border border-slate-800/90 p-6 rounded-3xl shadow-xl">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[11px] font-mono font-bold text-cyan-400 uppercase tracking-wider bg-cyan-950/80 px-2.5 py-0.5 rounded-lg border border-cyan-700/60">
              National Livestock Identification System (NLIS)
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
            <span>🔍</span>
            <span>Farmer & Herd Registry Intelligence</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Search farmers by name or village to inspect individual animal health status, RFID ear tags, and vaccination pedigree.
          </p>
        </div>

        <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 p-5 rounded-3xl shadow-lg space-y-3">
          <form onSubmit={handleSearch} className="flex gap-2.5">
            <div className="relative flex-1">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400 text-sm">
                🔍
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Farmer Name, Village, District, or Ear Tag ID..."
                className="w-full pl-10 pr-4 py-3 bg-slate-950 border border-slate-800 text-slate-100 rounded-2xl text-xs sm:text-sm placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-medium"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-xs sm:text-sm rounded-2xl transition shadow-lg shadow-cyan-950/50 cursor-pointer"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <div className="flex flex-wrap items-center gap-1.5 text-slate-400">
              {['All Farmers', ...Array.from(new Set(herds.map(h => h.district).filter(Boolean)))].map(tag => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => {
                    const query = tag === 'All Farmers' ? '' : tag;
                    setSearchQuery(query);
                    fetchHerds(query);
                  }}
                  className="px-2.5 py-1 bg-slate-950 hover:bg-slate-800 text-cyan-300 border border-slate-800 rounded-lg text-[11px] font-semibold transition cursor-pointer"
                >
                  {tag}
                </button>
              ))}
            </div>

            {herds.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={expandAll}
                  className="text-[11px] font-bold text-cyan-400 hover:text-cyan-300 transition cursor-pointer"
                >
                  Expand All
                </button>
                <span className="text-slate-600">•</span>
                <button
                  onClick={collapseAll}
                  className="text-[11px] font-bold text-slate-400 hover:text-slate-200 transition cursor-pointer"
                >
                  Collapse All
                </button>
              </div>
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-20 text-center text-slate-400 text-sm">
            <span className="animate-spin text-3xl block mb-2">⏳</span>
            Searching state livestock database...
          </div>
        ) : herds.length === 0 ? (
          <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800 p-12 rounded-3xl text-center text-slate-400 space-y-3">
            <span className="text-5xl block mb-1">🔎</span>
            <p className="text-base font-bold text-white">No farmer holding records found for '{searchQuery}'.</p>
            <p className="text-xs text-slate-500">Try searching by district name (Pune, Satara) or farmer name.</p>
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
              const allResolved = casesList.length > 0 && activeCases.length === 0;
              const vaccinatedCount = animalList.filter(a => a.vaccinations && a.vaccinations.length > 0).length;

              return (
                <div
                  key={herdKey}
                  className={`bg-slate-900/85 backdrop-blur-xl border rounded-3xl transition-all duration-200 shadow-xl overflow-hidden ${
                    isExpanded ? 'border-cyan-500/50 shadow-cyan-950/20' : 'border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  
                  <div
                    onClick={() => toggleExpand(herdKey)}
                    className="p-5 sm:p-6 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none hover:bg-slate-850/40 transition"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-600/20 to-teal-600/20 border border-emerald-500/30 flex items-center justify-center text-2xl shrink-0 mt-0.5">
                        👨‍🌾
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[10px] uppercase font-black text-cyan-400 tracking-wider bg-cyan-950/80 px-2.5 py-0.5 rounded-full border border-cyan-700/50">
                            Registered Farmer
                          </span>
                          {hasActiveCase ? (
                            <span className="text-[10px] font-black uppercase text-rose-300 bg-rose-950/80 px-2.5 py-0.5 rounded-full border border-rose-600/60 flex items-center gap-1">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-ping"></span>
                              Active Case Reported ({activeCases.length} Active)
                            </span>
                          ) : allResolved ? (
                            <span className="text-[10px] font-black uppercase text-emerald-300 bg-emerald-950/80 px-2.5 py-0.5 rounded-full border border-emerald-600/60 flex items-center gap-1">
                              <span>🟢</span>
                              <span>All Cases Resolved / Cleared</span>
                            </span>
                          ) : (
                            <span className="text-[10px] font-black uppercase text-emerald-300 bg-emerald-950/80 px-2.5 py-0.5 rounded-full border border-emerald-600/60 flex items-center gap-1">
                              <span>🟢</span>
                              <span>Herd Healthy</span>
                            </span>
                          )}
                        </div>

                        <h2 className="text-lg sm:text-xl font-black text-white">
                          {herd.ownerName || "Farmer Holding"}
                        </h2>

                        <p className="text-xs text-slate-300">
                          📍 {[herd.village, herd.block ? `Taluka ${herd.block}` : null, herd.district].filter(Boolean).join(', ') || 'Registered Location'} • 📞 <strong className="text-cyan-300">{herd.phone || herd.ownerPhone || "Contact on file"}</strong>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-start sm:self-center">
                      <div className="text-right hidden sm:block">
                        <span className="text-xs font-black text-white block">
                          {animalList.length} Livestock Registered
                        </span>
                        <span className="text-[11px] text-emerald-400">
                          {vaccinatedCount}/{animalList.length} Vaccinated
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(herdKey);
                        }}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${
                          isExpanded
                            ? 'bg-cyan-600 text-white shadow-md'
                            : 'bg-slate-950 text-cyan-300 border border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        <span>{isExpanded ? 'Hide Animals' : 'Inspect Herd'}</span>
                        <span className="text-xs">{isExpanded ? '▲' : '▼'}</span>
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-5 pb-6 sm:px-6 space-y-4 border-t border-slate-800/80 pt-4 bg-slate-950/40">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
                          <span>🐄</span>
                          <span>Registered Livestock Holdings ({animalList.length} Animals)</span>
                        </h3>
                        <span className="text-[11px] text-slate-500">
                          Click animal to verify clinical pedigree
                        </span>
                      </div>

                      {animalList.length === 0 ? (
                        <div className="p-6 bg-slate-950/80 rounded-2xl border border-slate-800 text-center text-xs text-slate-400">
                          No individual animal tags registered under this farmer yet.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {animalList.map((animal) => {
                            const isAnimalSick = casesList.some(c => 
                              c.status?.toLowerCase() !== 'resolved' && 
                              c.status?.toLowerCase() !== 'treated' && 
                              (c.animalId ? c.animalId === animal.id : (c.animalTag ? c.animalTag === animal.tagId : false))
                            );
                            const animalVaccines = animal.vaccinations || [];

                            return (
                              <div
                                key={animal.tagId || animal.id}
                                className={`p-4 rounded-2xl border space-y-3 transition shadow-sm ${
                                  isAnimalSick
                                    ? 'bg-rose-950/20 border-rose-800/60'
                                    : 'bg-slate-950/90 border-slate-800/90 hover:border-slate-700'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-mono font-black text-cyan-300 bg-slate-900 px-2.5 py-0.5 rounded-lg border border-slate-800">
                                        🏷️ {animal.tagId}
                                      </span>
                                      <span className="text-xs font-bold text-slate-300">
                                        {getSpeciesIcon(animal.species)} {animal.species} • {animal.age} yrs
                                      </span>
                                    </div>
                                    <div className="text-xs font-bold text-white pt-0.5">
                                      Species: <strong className="text-cyan-200 capitalize">{animal.species}</strong>
                                    </div>
                                  </div>

                                  <div>
                                    {isAnimalSick ? (
                                      <span className="text-[10px] font-black uppercase text-rose-300 bg-rose-950 px-2.5 py-1 rounded-lg border border-rose-600/70 flex items-center gap-1">
                                        <span>🔴</span>
                                        <span>Symptomatic</span>
                                      </span>
                                    ) : (
                                      <span className="text-[10px] font-black uppercase text-emerald-300 bg-emerald-950 px-2.5 py-1 rounded-lg border border-emerald-600/60 flex items-center gap-1">
                                        <span>🟢</span>
                                        <span>Healthy</span>
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="pt-2 border-t border-slate-900 text-xs">
                                  <span className="text-[11px] font-bold text-slate-400 block mb-1">
                                    💉 Vaccination Pedigree:
                                  </span>
                                  {animalVaccines.length > 0 ? (
                                    <div className="space-y-1">
                                      {animalVaccines.map((vac, vIdx) => (
                                        <div
                                          key={vIdx}
                                          className="flex items-center justify-between text-[11px] bg-slate-900/90 p-2 rounded-xl border border-slate-800"
                                        >
                                          <span className="font-bold text-slate-200">
                                            🛡️ {vac.vaccine}
                                          </span>
                                          <span className="text-slate-400 font-mono text-[10px]">
                                            Given: {vac.date}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <span className="text-[11px] text-amber-400/90 italic bg-amber-950/30 px-2 py-0.5 rounded border border-amber-800/40 block">
                                      ⚠️ No vaccines logged — Schedule FMD/LSD protocol
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {casesList.length > 0 && (
                        <div className="pt-3 border-t border-slate-800/80 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className={`text-xs font-bold flex items-center gap-1.5 ${allResolved ? 'text-emerald-400' : 'text-rose-300'}`}>
                              <span>📋</span>
                              <span>Clinical Case Reports from this Farmer ({casesList.length} {allResolved ? 'Treated & Resolved' : 'Cases'})</span>
                            </span>
                            {allResolved && (
                              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/80 px-2.5 py-0.5 rounded-full border border-emerald-700/60">
                                ✓ Fully Cleared by Vet
                              </span>
                            )}
                          </div>

                          {allResolved && (
                            <div className="bg-emerald-950/30 border border-emerald-600/50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-200">
                              <div className="flex items-center gap-3">
                                <span className="text-2xl">🛡️</span>
                                <div>
                                  <div className="font-bold text-white text-xs sm:text-sm">Post-Outbreak Recovery & Biosecurity Cleared</div>
                                  <p className="text-[11px] text-emerald-300/80 mt-0.5">
                                    All clinical disease cases for this holding have been treated and resolved. Animals are in convalescence. Recommended protocol: Administer prophylactic booster immunization within 14–21 days.
                                  </p>
                                </div>
                              </div>
                              <Link
                                to="/cases"
                                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition shadow-md shrink-0 self-start sm:self-auto cursor-pointer"
                              >
                                View Case Archive →
                              </Link>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {casesList.map((c) => (
                              <div
                                key={c.id}
                                className="bg-slate-950 p-3 rounded-2xl border border-slate-800 flex items-center justify-between gap-3 hover:border-slate-700 transition"
                              >
                                <div className="space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[11px] font-bold text-cyan-400">{c.id}</span>
                                    <UrgencyBadge urgency={c.prediction?.urgency} status={c.status} size="sm" />
                                  </div>
                                  <div className="text-xs font-bold text-white capitalize">{c.prediction?.disease?.replace(/_/g, ' ')}</div>
                                  <div className="text-[10px] text-slate-400">{c.createdAt ? new Date(c.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Recent'}</div>
                                </div>

                                <Link
                                  to={`/cases/${c.id}`}
                                  className="px-3 py-1.5 bg-slate-900 hover:bg-cyan-600 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition shrink-0"
                                >
                                  Inspect Case →
                                </Link>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

      </main>
    </div>
  );
}
