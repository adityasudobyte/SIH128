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
  const targetFarmer = searchParams.get('farmer');
  const targetFarmerId = searchParams.get('farmerId');
  const targetHerd = searchParams.get('herd');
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
    // 1. If filtering by farm / farmer
    if (targetFarmerId && (String(item.reporterId) === String(targetFarmerId) || String(item.reporter_id) === String(targetFarmerId))) {
      return true;
    }
    if (targetHerd && (String(item.herdId) === String(targetHerd) || String(item.herd_id) === String(targetHerd))) {
      return true;
    }
    if (targetFarmer) {
      const cleanTargetF = targetFarmer.toLowerCase().trim();
      const fName = (item.farmer?.name || '').toLowerCase().trim();
      if (fName && (fName.includes(cleanTargetF) || cleanTargetF.includes(fName))) {
        return true;
      }
    }

    // 2. If filtering by outbreak disease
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
      setReports(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Reports load error:", err);
      setError("Failed to synchronize epizootic case registry from central database.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const hasClusterFilter = Boolean(targetDisease || targetOutbreak || targetFarmer || targetFarmerId || targetHerd);

  const filtered = reports.filter((item) => {
    if (hasClusterFilter && !clusterExpanded && !isOutbreakClusterCase(item)) {
      return false;
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const idMatch = String(item.id).includes(q);
      const villageMatch = item.location?.village?.toLowerCase().includes(q);
      const districtMatch = item.location?.district?.toLowerCase().includes(q);
      const diseaseMatch = item.prediction?.disease?.toLowerCase().includes(q);
      const farmerMatch = item.farmer?.name?.toLowerCase().includes(q);
      const speciesMatch = item.animalType?.toLowerCase().includes(q);
      if (!idMatch && !villageMatch && !districtMatch && !diseaseMatch && !farmerMatch && !speciesMatch) {
        return false;
      }
    }

    if (urgencyFilter !== 'ALL') {
      const u = (item.prediction?.urgency || '').toLowerCase();
      if (u !== urgencyFilter.toLowerCase()) return false;
    }

    if (statusFilter !== 'ALL') {
      const s = (item.status || '').toLowerCase();
      if (s !== statusFilter.toLowerCase()) return false;
    }

    if (diseaseFilter !== 'ALL') {
      const d = (item.prediction?.disease || '').toUpperCase();
      if (!d.includes(diseaseFilter)) return false;
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    let valA, valB;
    if (sortField === 'id') {
      valA = a.id;
      valB = b.id;
    } else if (sortField === 'createdAt') {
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
    link.setAttribute("download", `PashuRaksha_Epizootic_Registry_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      
      {/* Header Banner */}
      <div className="van-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border-emerald-500/30">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400">
              National Epizootic Registry • Clinical Surveillance
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <span>📑</span>
            <span>Notifiable Livestock Disease Clinical Case Registry</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Standardized epizootic morbidity intake, clinical differentials, and jurisdictional containment tracking.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => loadReports(true)}
            disabled={loading || refreshing}
            className="px-4 py-2 bg-slate-100 dark:bg-[#0B251D] hover:bg-slate-200 dark:hover:bg-emerald-500/20 text-slate-800 dark:text-emerald-300 border border-slate-200 dark:border-emerald-500/20 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <svg className={`w-3.5 h-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>{refreshing ? 'Syncing...' : 'Sync Registry'}</span>
          </button>
          <button
            onClick={handleExportCSV}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer shadow-sm shadow-emerald-950/20"
          >
            <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400 flex items-center justify-between">
          <span>⚠️ {error}</span>
          <button onClick={() => loadReports(true)} className="font-bold underline cursor-pointer">Retry</button>
        </div>
      )}

      {/* Filters Bar */}
      <div className="van-card p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
              Live Search
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ID, Village, Disease, Producer..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-slate-900 dark:text-white text-xs placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
              Urgency Level
            </label>
            <select
              value={urgencyFilter}
              onChange={(e) => setUrgencyFilter(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Urgency Grades</option>
              <option value="critical">Critical (Immediate Quarantine)</option>
              <option value="high">High (Field Audit Required)</option>
              <option value="moderate">Moderate</option>
              <option value="low">Low (Routine Surveillance)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
              Clinical Triage Status
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Clinical Statuses</option>
              <option value="Pending">Pending Audit</option>
              <option value="Reviewed">Clinically Reviewed</option>
              <option value="Sample Collected">Sample Collected</option>
              <option value="Lab Confirmed">Lab Confirmed (Reference Lab)</option>
              <option value="Escalated">Escalated to State Directorate</option>
              <option value="Resolved">Resolved / Quarantine Lifted</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
              Pathotype Differential
            </label>
            <select
              value={diseaseFilter}
              onChange={(e) => setDiseaseFilter(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="ALL">All Diagnoses</option>
              <option value="FMD">FMD (Foot & Mouth Disease)</option>
              <option value="LSD">LSD (Lumpy Skin Disease)</option>
              <option value="HS">HS (Hemorrhagic Septicemia)</option>
              <option value="BQ">BQ (Black Quarter)</option>
              <option value="BRUC">Brucellosis</option>
              <option value="PPR">PPR (Peste des Petits Ruminants)</option>
              <option value="REVW">🩺 Clinical Review Warranted</option>
            </select>
          </div>

        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-emerald-500/10">
          <span>Active Registry Records: <strong className="text-slate-900 dark:text-white font-mono">{sorted.length}</strong> of {reports.length}</span>
          <span className="font-mono text-emerald-600 dark:text-emerald-400">Order: {sortField} ({sortAsc ? 'Ascending' : 'Descending'})</span>
        </div>
      </div>

      {/* Active Cluster Banner */}
      {hasClusterFilter && (
        <div className="van-card p-5 border-2 border-emerald-500/40 bg-emerald-500/5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-2xl">{targetFarmer || targetFarmerId ? '🏡' : '🎯'}</span>
            <div>
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                <span>{targetFarmer || targetFarmerId ? 'Farm Anchor Registry Filter:' : 'Active Epizootic Cluster Filter:'}</span>
                <span className="px-2 py-0.5 bg-emerald-600 text-white rounded-md font-mono font-bold">
                  {targetFarmer 
                    ? targetFarmer 
                    : targetFarmerId 
                      ? `Producer #${targetFarmerId}` 
                      : `${targetOutbreak ? `${targetOutbreak} • ` : ''}${targetDisease || 'Cluster'}`}
                </span>
                {targetDistrict && (
                  <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-[#061A14] text-slate-700 dark:text-slate-300 font-mono">
                    📍 {targetDistrict}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {!clusterExpanded
                  ? `Filtering to ${sorted.length} case${sorted.length === 1 ? '' : 's'} registered under this ${targetFarmer || targetFarmerId ? 'producer holding' : 'quarantine cluster'}.`
                  : `Showing all ${reports.length} records. Cluster cases are highlighted in the registry below.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!clusterExpanded ? (
              <button
                type="button"
                onClick={() => setClusterExpanded(true)}
                className="px-3.5 py-1.5 bg-emerald-600 text-white rounded-lg font-bold text-xs hover:bg-emerald-700 transition"
              >
                Show All Cases
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setClusterExpanded(false)}
                className="px-3.5 py-1.5 bg-slate-200 dark:bg-emerald-950 text-slate-800 dark:text-emerald-200 rounded-lg font-bold text-xs"
              >
                Filter Back to Cluster
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSearchParams({});
                setClusterExpanded(false);
              }}
              className="px-3 py-1.5 bg-slate-200 dark:bg-[#061A14] hover:bg-slate-300 text-slate-600 dark:text-slate-400 rounded-lg text-xs font-bold"
            >
              ✕ Reset Filter
            </button>
          </div>
        </div>
      )}

      {/* Table Card */}
      <div className="van-card overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-emerald-500/20">
              <div className="skeleton-shimmer h-5 w-48" />
              <div className="skeleton-shimmer h-5 w-24" />
            </div>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="flex items-center gap-4 py-3 border-b border-slate-100 dark:border-emerald-500/10 last:border-0">
                <div className="skeleton-shimmer h-6 w-24 shrink-0" />
                <div className="skeleton-shimmer h-5 w-28 shrink-0" />
                <div className="skeleton-shimmer h-5 w-20 shrink-0" />
                <div className="skeleton-shimmer h-5 flex-1" />
                <div className="skeleton-shimmer h-6 w-24 shrink-0" />
                <div className="skeleton-shimmer h-6 w-24 shrink-0" />
                <div className="skeleton-shimmer h-6 w-24 shrink-0" />
              </div>
            ))}
          </div>
        ) : sorted.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <span className="text-4xl block mb-1">🔎</span>
            <p className="text-sm font-bold text-slate-900 dark:text-white">No records match the active criteria</p>
            <p className="text-xs text-slate-500">Modify your search query or reset filter parameters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-[#061A14] border-b border-slate-200 dark:border-emerald-500/20 text-slate-600 dark:text-slate-300 font-bold uppercase tracking-wider">
                  <th className="p-4 cursor-pointer hover:text-emerald-600" onClick={() => handleSort('id')}>
                    Case ID {sortField === 'id' && (sortAsc ? '▲' : '▼')}
                  </th>
                  <th className="p-4 cursor-pointer hover:text-emerald-600" onClick={() => handleSort('createdAt')}>
                    Timestamp {sortField === 'createdAt' && (sortAsc ? '▲' : '▼')}
                  </th>
                  <th className="p-4">Species</th>
                  <th className="p-4 cursor-pointer hover:text-emerald-600" onClick={() => handleSort('disease')}>
                    Differential Diagnosis {sortField === 'disease' && (sortAsc ? '▲' : '▼')}
                  </th>
                  <th className="p-4 cursor-pointer hover:text-emerald-600" onClick={() => handleSort('urgency')}>
                    Urgency {sortField === 'urgency' && (sortAsc ? '▲' : '▼')}
                  </th>
                  <th className="p-4">Clinical Status</th>
                  <th className="p-4">Lead Officer</th>
                  <th className="p-4">Jurisdiction</th>
                  <th className="p-4 text-right">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-emerald-500/10">
                {sorted.map((item) => {
                  const isClusterMatch = isOutbreakClusterCase(item);
                  const isBlinking = (highlightId && (item.id === highlightId || String(item.id).includes(highlightId))) ||
                                     (clusterExpanded && isClusterMatch);
                  const isMyCase = user && (Number(item.assignedVetId) === Number(user.id) || (item.assignedVetName && user.name && item.assignedVetName.toLowerCase().includes(user.name.toLowerCase())));

                  return (
                    <tr
                      key={item.id}
                      onClick={() => navigate(`/cases/${item.id}`)}
                      className={`transition-colors duration-150 cursor-pointer group ${
                        isBlinking
                          ? "bg-emerald-500/15 ring-2 ring-emerald-500"
                          : isClusterMatch
                          ? "bg-emerald-500/5 hover:bg-emerald-500/10"
                          : "hover:bg-slate-50 dark:hover:bg-emerald-500/5"
                      }`}
                    >
                      <td className="p-4 font-mono font-bold text-emerald-600 dark:text-emerald-400 group-hover:underline">
                        #{item.id}
                      </td>
                      <td className="p-4 text-slate-500 dark:text-slate-400 font-mono">
                        {item.createdAt ? new Date(item.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit'
                        }) : 'Recent'}
                      </td>
                      <td className="p-4 capitalize font-semibold text-slate-800 dark:text-slate-200">
                        🐄 {item.animalType}
                      </td>
                      <td className="p-4 font-bold text-slate-900 dark:text-white">
                        <div className={item.prediction?.disease?.toLowerCase().includes('review') ? "text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1.5" : "capitalize"}>
                          <span>{item.prediction?.disease?.replace(/_/g, ' ') || 'Clinical Evaluation'}</span>
                        </div>
                        {item.prediction?.confidence ? (
                          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-mono">
                            Diagnostic Confidence: {Math.round(item.prediction.confidence * 100 > 100 ? item.prediction.confidence : item.prediction.confidence * 100)}%
                          </span>
                        ) : (
                          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-mono font-bold">
                            ⚠️ Clinical Review Warranted
                          </span>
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
                          <span className="whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-[10px] font-bold">
                            <span className="text-[11px] leading-none">⚠️</span>
                            <span>Unassigned</span>
                          </span>
                        ) : isMyCase ? (
                          <span className="whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 text-[10px] font-bold">
                            <span className="text-[11px] leading-none">🛡️</span>
                            <span>You (Lead)</span>
                          </span>
                        ) : (
                          <span className="whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-[#061A14] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-emerald-500/20 text-[10px] font-semibold truncate max-w-[120px]">
                            <span>Dr. {item.assignedVetName?.split(' ')[0] || 'Officer'}</span>
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-slate-600 dark:text-slate-400">
                        <div className="font-semibold text-slate-900 dark:text-white">{item.location?.village || item.village || 'Field Sector'}</div>
                        <div className="text-[10px]">{item.location?.district || item.district || 'Purandhar'}</div>
                      </td>
                      <td className="p-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            title="View location pin on live surveillance map"
                            onClick={(e) => {
                              e.stopPropagation();
                              const lat = item.location?.lat || item.latitude || (item.district?.toLowerCase().includes('howrah') ? 22.5958 : 18.3975);
                              const lng = item.location?.lng || item.longitude || (item.district?.toLowerCase().includes('howrah') ? 88.2636 : 74.0970);
                              navigate(`/map?caseId=${item.id}&lat=${lat}&lng=${lng}`);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold transition cursor-pointer shadow-xs"
                          >
                            <span>📍</span>
                            <span>Map</span>
                          </button>
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-[#0B251D] group-hover:bg-emerald-600 text-slate-700 dark:text-slate-300 group-hover:text-white rounded-xl text-xs font-bold transition shadow-xs">
                            Inspect <span>→</span>
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
