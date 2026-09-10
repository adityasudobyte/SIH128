import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import UrgencyBadge from '../../components/UrgencyBadge';
import StatusBadge from '../../components/StatusBadge';

export default function CaseTable() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const targetDisease = searchParams.get('disease');
  const targetOutbreak = searchParams.get('outbreak');
  const targetDistrict = searchParams.get('district');
  const highlightId = searchParams.get('highlight');

  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [diseaseFilter, setDiseaseFilter] = useState('ALL');
  const [sortField, setSortField] = useState('createdAt');
  const [sortAsc, setSortAsc] = useState(false);

  const [clusterExpanded, setClusterExpanded] = useState(false);

  const isOutbreakClusterCase = (item) => {
    if (!targetDisease && !targetOutbreak) return false;

    let diseaseMatch = false;
    if (targetDisease) {
      const cleanTarget = targetDisease.toLowerCase().replace(/[\s_-]+/g, '');
      const itemPred = (item.prediction?.disease || '').toLowerCase().replace(/[\s_-]+/g, '');
      const itemConf = (item.confirmedDisease || '').toLowerCase().replace(/[\s_-]+/g, '');
      
      const predMatch = Boolean(itemPred && (itemPred.includes(cleanTarget) || cleanTarget.includes(itemPred)));
      const confMatch = Boolean(itemConf && (itemConf.includes(cleanTarget) || cleanTarget.includes(itemConf)));
      diseaseMatch = predMatch || confMatch;
    } else {
      diseaseMatch = true;
    }

    let districtMatch = true;
    if (targetDistrict) {
      const cleanDistrict = targetDistrict.toLowerCase().trim();
      const itemDistrict = (item.location?.district || '').toLowerCase().trim();
      districtMatch = Boolean(itemDistrict && (itemDistrict.includes(cleanDistrict) || cleanDistrict.includes(itemDistrict)));
    }

    return diseaseMatch && districtMatch;
  };

  const loadReports = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const data = await api.getReports();
      setReports(data || []);
    } catch (err) {
      console.error("Error loading case table:", err);
      setError(err.message || "Failed to load clinical cases from database.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const filtered = reports.filter((item) => {
    
    if ((targetDisease || targetOutbreak) && !clusterExpanded) {
      if (!isOutbreakClusterCase(item)) {
        return false;
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = item.id?.toLowerCase().includes(q);
      const matchVillage = item.location?.village?.toLowerCase().includes(q);
      const matchDistrict = item.location?.district?.toLowerCase().includes(q);
      const matchDisease = item.prediction?.disease?.toLowerCase().includes(q);
      const matchFarmer = item.farmer?.name?.toLowerCase().includes(q);
      if (!matchId && !matchVillage && !matchDistrict && !matchDisease && !matchFarmer) {
        return false;
      }
    }

    if (urgencyFilter !== 'ALL' && item.prediction?.urgency?.toLowerCase() !== urgencyFilter.toLowerCase()) {
      return false;
    }

    if (statusFilter !== 'ALL' && item.status !== statusFilter) {
      return false;
    }

    if (diseaseFilter !== 'ALL' && item.prediction?.diseaseCode !== diseaseFilter) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    let valA = a[sortField];
    let valB = b[sortField];

    if (sortField === 'createdAt') {
      valA = new Date(a.createdAt || 0).getTime();
      valB = new Date(b.createdAt || 0).getTime();
    } else if (sortField === 'disease') {
      valA = a.prediction?.disease || '';
      valB = b.prediction?.disease || '';
    } else if (sortField === 'urgency') {
      const rank = { critical: 4, high: 3, moderate: 2, low: 1 };
      valA = rank[a.prediction?.urgency] || 0;
      valB = rank[b.prediction?.urgency] || 0;
    }

    if (valA < valB) return sortAsc ? -1 : 1;
    if (valA > valB) return sortAsc ? 1 : -1;
    return 0;
  });

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  const handleExportCSV = () => {
    const headers = ["Case ID", "Date", "Species", "Disease", "Confidence", "Urgency", "Status", "Village", "District", "Farmer"];
    const rows = sorted.map(r => [
      r.id,
      r.createdAt,
      r.animalType,
      `"${r.prediction?.disease || ''}"`,
      r.prediction?.confidence,
      r.prediction?.urgency,
      r.status,
      r.location?.village,
      r.location?.district,
      `"${r.farmer?.name || ''}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `PashuSwasthya_Cases_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen pb-20">
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        
        <div className="bg-slate-900/85 backdrop-blur-xl border border-slate-800/90 p-6 rounded-3xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-mono font-bold text-cyan-400 uppercase tracking-wider bg-cyan-950/80 px-2.5 py-0.5 rounded-lg border border-cyan-700/60">
                Epidemiological Registry
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
              <span>📑</span>
              <span>Livestock Disease Clinical Case Registry</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Search, sort, filter, and review field reports from farmers & rural dispensaries
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => loadReports(true)}
              disabled={loading || refreshing}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-800/80 hover:border-cyan-600 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <span className={refreshing ? 'animate-spin inline-block' : ''}>🔄</span>
              <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 hover:border-slate-600 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer"
            >
              <span>📥</span>
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-rose-950/90 border border-rose-600/80 text-rose-200 px-5 py-3.5 rounded-2xl flex items-center justify-between text-xs shadow-lg">
            <div className="flex items-center gap-2.5">
              <span className="text-base">⚠️</span>
              <span><strong>Caseload Telemetry Alert:</strong> {error}</span>
            </div>
            <button
              onClick={() => loadReports(true)}
              className="px-3 py-1.5 bg-rose-800 hover:bg-rose-700 text-white font-bold rounded-xl transition cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        )}

        <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 p-4 sm:p-5 rounded-3xl shadow-lg space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            
            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Live Search
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 text-xs">
                  🔍
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ID, Village, Disease, Farmer..."
                  className="w-full pl-8 pr-3 py-2 bg-slate-950 border border-slate-800 text-slate-100 rounded-xl text-xs placeholder-slate-500 focus:outline-none focus:border-cyan-500 font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Urgency
              </label>
              <select
                value={urgencyFilter}
                onChange={(e) => setUrgencyFilter(e.target.value)}
                className="w-full py-2 px-3 bg-slate-950 border border-slate-800 text-slate-100 rounded-xl text-xs focus:outline-none focus:border-cyan-500 font-semibold cursor-pointer"
              >
                <option value="ALL">All Urgencies</option>
                <option value="critical">Critical Only</option>
                <option value="high">High Only</option>
                <option value="moderate">Moderate Only</option>
                <option value="low">Low Only</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Triage Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full py-2 px-3 bg-slate-950 border border-slate-800 text-slate-100 rounded-xl text-xs focus:outline-none focus:border-cyan-500 font-semibold cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Reviewed">Reviewed</option>
                <option value="Sample Collected">Sample Collected</option>
                <option value="Lab Confirmed">Lab Confirmed</option>
                <option value="Escalated">Escalated</option>
                <option value="Resolved">Resolved</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">
                Disease Code
              </label>
              <select
                value={diseaseFilter}
                onChange={(e) => setDiseaseFilter(e.target.value)}
                className="w-full py-2 px-3 bg-slate-950 border border-slate-800 text-slate-100 rounded-xl text-xs focus:outline-none focus:border-cyan-500 font-semibold cursor-pointer"
              >
                <option value="ALL">All Diagnoses</option>
                <option value="FMD">FMD (Foot & Mouth)</option>
                <option value="LSD">LSD (Lumpy Skin)</option>
                <option value="HS">HS (Hemorrhagic Septicemia)</option>
                <option value="BQ">BQ (Black Quarter)</option>
                <option value="BRUC">Brucellosis</option>
                <option value="PPR">PPR (Goat Plague)</option>
                <option value="REVW">🩺 Clinical Review Needed</option>
              </select>
            </div>

          </div>

          <div className="flex items-center justify-between text-xs text-slate-400 pt-1 border-t border-slate-800/80">
            <span>Showing <strong className="text-white">{sorted.length}</strong> of {reports.length} total records</span>
            <span className="font-mono text-cyan-400">Sort: {sortField} ({sortAsc ? 'Asc' : 'Desc'})</span>
          </div>
        </div>

        {(targetDisease || targetOutbreak) && (
          <div className="bg-gradient-to-r from-cyan-950/90 via-slate-900/90 to-cyan-950/90 border-2 border-cyan-400/80 p-5 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs text-cyan-200 shadow-2xl shadow-cyan-950/50">
            <div className="flex items-center gap-3.5">
              <span className="text-3xl">🎯</span>
              <div>
                <div className="font-black text-sm text-white flex flex-wrap items-center gap-2">
                  <span>{!clusterExpanded ? "Outbreak Cluster Filter Active:" : "Full Registry View (Cluster Highlighted):"}</span>
                  <span className="px-2.5 py-0.5 bg-cyan-900/90 text-cyan-200 rounded-lg border border-cyan-600 uppercase font-mono font-bold">
                    {targetOutbreak ? `${targetOutbreak} • ` : ''}{targetDisease}
                  </span>
                  {targetDistrict && (
                    <span className="px-2 py-0.5 bg-slate-950 text-slate-300 rounded-md border border-slate-700 text-[11px]">
                      📍 {targetDistrict}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-cyan-300/90 mt-1">
                  {!clusterExpanded
                    ? `Showing only ${sorted.length} cases directly linked to this outbreak cluster.`
                    : `Showing all ${reports.length} records in case registry. Matching cluster cases are highlighted below.`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 self-start md:self-auto">
              {!clusterExpanded ? (
                <button
                  type="button"
                  onClick={() => setClusterExpanded(true)}
                  className="px-4 py-2.5 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white rounded-xl font-bold transition shadow-lg flex items-center gap-1.5 cursor-pointer text-xs"
                >
                  <span>🌐</span>
                  <span>Expand All (Show Full Registry)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setClusterExpanded(false)}
                  className="px-4 py-2.5 bg-cyan-800 hover:bg-cyan-700 text-cyan-100 rounded-xl font-bold transition shadow-md flex items-center gap-1.5 cursor-pointer text-xs"
                >
                  <span>🎯</span>
                  <span>Filter Back to Cluster Only</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setSearchParams({});
                  setClusterExpanded(false);
                }}
                className="px-3 py-2.5 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white rounded-xl border border-slate-800 transition font-bold text-xs cursor-pointer"
                title="Clear filter and exit cluster inspection"
              >
                ✕ Clear
              </button>
            </div>
          </div>
        )}

        <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 rounded-3xl shadow-xl overflow-hidden">
          {loading ? (
            <div className="py-20 text-center text-slate-400">
              <span className="animate-spin text-3xl block mb-2">⏳</span> Loading cases database...
            </div>
          ) : sorted.length === 0 ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <span className="text-4xl block mb-1">🔎</span>
              <p className="text-base font-bold text-white">No cases match your filters</p>
              <p className="text-xs text-slate-500">Try adjusting your search query or reset filters.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-950/80 border-b border-slate-800 text-slate-400 uppercase tracking-wider font-bold">
                    <th className="p-4 cursor-pointer hover:text-white" onClick={() => handleSort('id')}>
                      Case ID {sortField === 'id' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th className="p-4 cursor-pointer hover:text-white" onClick={() => handleSort('createdAt')}>
                      Date / Time {sortField === 'createdAt' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th className="p-4">Species</th>
                    <th className="p-4 cursor-pointer hover:text-white" onClick={() => handleSort('disease')}>
                      Predicted Disease {sortField === 'disease' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th className="p-4 cursor-pointer hover:text-white" onClick={() => handleSort('urgency')}>
                      Urgency {sortField === 'urgency' && (sortAsc ? '▲' : '▼')}
                    </th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Attending Doctor</th>
                    <th className="p-4">Location</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {sorted.map((item) => {
                    const isClusterMatch = isOutbreakClusterCase(item);
                    
                    const isBlinking = (highlightId && (item.id === highlightId || String(item.id).includes(highlightId))) ||
                                       (clusterExpanded && isClusterMatch);
                    const isMyCase = user && (Number(item.assignedVetId) === Number(user.id) || (item.assignedVetName && user.name && item.assignedVetName.toLowerCase().includes(user.name.toLowerCase())));

                    return (
                      <tr
                        key={item.id}
                        onClick={() => navigate(`/cases/${item.id}`)}
                        className={`transition-all duration-300 cursor-pointer group ${
                          isBlinking
                            ? "bg-cyan-950/60 ring-2 ring-cyan-400 shadow-[0_0_20px_rgba(6,182,212,0.4)]"
                            : isClusterMatch
                            ? "hover:bg-slate-800/60 bg-slate-900/40"
                            : "hover:bg-slate-800/50"
                        }`}
                      >
                        <td className="p-4 font-mono font-bold text-cyan-300 group-hover:underline">
                          {item.id}
                        </td>
                        <td className="p-4 text-slate-400">
                          {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit'
                          }) : 'Recent'}
                        </td>
                        <td className="p-4 capitalize font-semibold text-slate-200">
                          🐄 {item.animalType} ({item.ageYears}y)
                        </td>
                        <td className="p-4 font-bold text-white">
                          <div className={item.prediction?.disease?.toLowerCase().includes('review') ? "text-amber-300 font-extrabold flex items-center gap-1.5" : "capitalize"}>
                            {item.prediction?.disease?.toLowerCase().includes('review') && <span>🩺</span>}
                            <span>{item.prediction?.disease?.replace(/_/g, ' ')}</span>
                          </div>
                          {item.prediction?.confidence ? (
                            <span className="text-[10px] text-emerald-400 font-mono">Conf: {item.prediction.confidence}%</span>
                          ) : (
                            <span className="text-[10px] text-amber-400/90 font-mono font-bold">⚠️ Review Required</span>
                          )}
                        </td>
                        <td className="p-4">
                          <UrgencyBadge urgency={item.prediction?.urgency} status={item.status} size="sm" />
                        </td>
                        <td className="p-4">
                          <StatusBadge status={item.status} size="sm" />
                        </td>
                        <td className="p-4">
                          {!item.assignedVetId ? (
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                              ⚠️ Unclaimed
                            </span>
                          ) : isMyCase ? (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-bold">
                              🛡️ You (Lead)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-semibold truncate max-w-[120px] inline-block">
                              Dr. {item.assignedVetName?.split(' ')[0] || 'Assigned'}
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-slate-300">
                          <div>{item.location?.village}</div>
                          <div className="text-[10px] text-slate-400">{item.location?.district}</div>
                        </td>
                        <td className="p-4 text-right">
                          <span className="px-3 py-1.5 bg-slate-800 group-hover:bg-cyan-600 text-slate-200 group-hover:text-white rounded-xl text-[11px] font-bold transition shadow-xs">
                            Inspect →
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </main>
    </div>
  );
}
