import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { api } from '../../services/api';
import UrgencyBadge from '../../components/UrgencyBadge';
import StatusBadge from '../../components/StatusBadge';
import FarmerTabs from '../../components/FarmerTabs';

export default function MyReports() {
  const { lang, t } = useLanguage();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);
  const [filterUrgency, setFilterUrgency] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [error, setError] = useState(null);

  const fetchReports = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getReports();
      setReports(data || []);
    } catch (err) {
      console.error("Error fetching reports:", err);
      setError(err.message || "Failed to load reports from database.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const toggleExpand = (id) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const filteredReports = reports.filter((rep) => {
    if (filterUrgency !== 'ALL' && rep.prediction?.urgency?.toLowerCase() !== filterUrgency.toLowerCase()) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchId = rep.id?.toLowerCase().includes(q);
      const matchDisease = rep.prediction?.disease?.toLowerCase().includes(q);
      const matchVillage = rep.location?.village?.toLowerCase().includes(q);
      if (!matchId && !matchDisease && !matchVillage) return false;
    }
    return true;
  });

  const totalReports = reports.length;
  const activeCriticalCount = reports.filter(r => 
    r.status?.toLowerCase() !== 'resolved' && 
    r.status?.toLowerCase() !== 'treated' && 
    (r.prediction?.urgency === 'critical' || r.prediction?.urgency === 'high')
  ).length;
  const resolvedCount = reports.filter(r => r.status?.toLowerCase() === 'resolved' || r.status?.toLowerCase() === 'treated').length;

  return (
    <div className="min-h-screen pb-28 pt-4 px-3 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <FarmerTabs />

        <div className="van-card p-6 rounded-3xl border border-slate-200 dark:border-emerald-500/20 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2.5">
                <span className="text-2xl">📋</span>
                <span>{t('myReportsTitle')}</span>
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {t('myReportsSubtitle')}
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={fetchReports}
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-[#0B251D] dark:hover:bg-[#11382C] text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl border border-slate-200 dark:border-emerald-500/20 transition cursor-pointer disabled:opacity-50"
                title="Refresh my reports"
              >
                <span className={loading ? 'animate-spin inline-block' : ''}>🔄</span>
                <span>{loading ? 'Refreshing...' : t('refresh')}</span>
              </button>
              <Link
                to="/report"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black rounded-xl shadow-lg shadow-emerald-950/20 transition active:scale-95 cursor-pointer"
              >
                <span>➕</span>
                <span>{t('navReport')}</span>
              </Link>
            </div>
          </div>

          {error && (
            <div className="bg-rose-50 dark:bg-rose-950/90 border border-rose-300 dark:border-rose-600/80 text-rose-900 dark:text-rose-200 px-4 py-3 rounded-2xl flex items-center justify-between text-xs shadow-lg">
              <span>⚠️ {error}</span>
              <button
                onClick={fetchReports}
                className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white font-bold rounded-lg cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          <div className="grid grid-cols-3 gap-2.5 pt-1">
            <div className="bg-slate-50 dark:bg-[#061A14]/70 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
              <span className="text-slate-500 dark:text-slate-400 text-[11px] block font-bold">{t('totalFiled')}</span>
              <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">{totalReports}</span>
            </div>
            <div className="bg-slate-50 dark:bg-[#061A14]/70 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
              <span className="text-rose-600 dark:text-rose-400 text-[11px] block font-bold">{t('activeUrgent')}</span>
              <span className={`text-lg sm:text-xl font-black ${activeCriticalCount > 0 ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-600 dark:text-emerald-400'}`}>
                {activeCriticalCount}
              </span>
            </div>
            <div className="bg-slate-50 dark:bg-[#061A14]/70 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 text-center">
              <span className="text-emerald-600 dark:text-emerald-400 text-[11px] block font-bold">{t('resolvedCases')}</span>
              <span className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-300">{resolvedCount}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <div className="relative flex-1">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 text-xs">
                🔍
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchReportsPlaceholder')}
                className="w-full pl-8 pr-4 py-2 bg-white dark:bg-[#061A14] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 rounded-xl text-xs placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-medium"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-800 dark:hover:text-white text-xs cursor-pointer"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {['ALL', 'CRITICAL', 'HIGH', 'MODERATE', 'LOW'].map(lvl => (
                <button
                  key={lvl}
                  onClick={() => setFilterUrgency(lvl)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    filterUrgency === lvl
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-slate-50 dark:bg-[#061A14] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-slate-200 dark:border-slate-800"
                  }`}
                >
                  {lvl === 'ALL' ? t('allUrgency') : lvl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="van-card p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="skeleton-shimmer h-6 w-36" />
                  <div className="skeleton-shimmer h-6 w-20" />
                </div>
                <div className="skeleton-shimmer h-4 w-48" />
                <div className="skeleton-shimmer h-12 w-full" />
              </div>
            ))}
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="van-card p-10 rounded-3xl border border-slate-200 dark:border-slate-800 text-center space-y-4">
            <span className="text-5xl block mb-1">📭</span>
            <p className="text-base font-bold text-slate-800 dark:text-slate-200">{t('noReports')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              No reports match your selected search criteria. File a new report to trigger health surveillance.
            </p>
            <Link
              to="/report"
              className="inline-block py-3 px-6 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black rounded-xl shadow-lg cursor-pointer"
            >
              {t('navReport')}
            </Link>
          </div>
        ) : (
          <div className="space-y-3.5">
            {filteredReports.map((rep) => {
              const isExpanded = expandedId === rep.id;
              const dateStr = rep.createdAt ? new Date(rep.createdAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              }) : 'Recently';

              const advisory = rep.prediction?.advisories?.[lang] || rep.prediction?.advisories?.['en'];

              return (
                <div
                  key={rep.id}
                  className="van-card rounded-3xl border border-slate-200 dark:border-emerald-500/20 shadow-lg overflow-hidden transition-all duration-200 hover:border-emerald-500/40"
                >
                  <div
                    onClick={() => toggleExpand(rep.id)}
                    className="p-5 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 select-none"
                  >
                    <div className="space-y-2 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-mono font-bold text-cyan-700 dark:text-cyan-300 bg-slate-100 dark:bg-[#061A14] px-2.5 py-0.5 rounded-lg border border-slate-200 dark:border-slate-800">
                          {rep.id}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          🕒 {dateStr}
                        </span>
                      </div>

                      <h3 className={`text-base sm:text-lg font-black leading-snug ${rep.prediction?.disease?.toLowerCase().includes('review') ? 'text-amber-600 dark:text-amber-300 flex items-center gap-1.5' : 'text-slate-900 dark:text-white'}`}>
                        {rep.prediction?.disease?.toLowerCase().includes('review') && <span>🩺</span>}
                        <span>{rep.prediction?.disease || "Reported Health Condition"}</span>
                      </h3>

                      <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 capitalize">
                          🐄 {rep.animalType} {rep.ageYears ? `(${rep.ageYears} yrs)` : ''}
                        </span>
                        <span>📍 {rep.location?.village}, {rep.location?.district}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 sm:flex-col sm:items-end justify-between pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-slate-800/80">
                      <StatusBadge status={rep.status} size="sm" />
                      {rep.status?.toLowerCase() !== 'resolved' && rep.status?.toLowerCase() !== 'treated' && (
                        <UrgencyBadge urgency={rep.prediction?.urgency} status={rep.status} size="sm" />
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="bg-slate-50/90 dark:bg-[#061A14]/90 p-5 border-t border-slate-200 dark:border-slate-800/90 text-xs space-y-4">
                      
                      <div>
                        <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                          {t('reportedClinicalSymptoms')}:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {rep.symptoms?.map((s) => (
                            <span
                              key={s}
                              className="bg-white dark:bg-[#0B251D] border border-slate-200 dark:border-emerald-500/20 px-3 py-1 rounded-xl text-slate-800 dark:text-slate-200 font-semibold shadow-2xs"
                            >
                              ✓ {s.replace(/_/g, ' ')}
                            </span>
                          ))}
                        </div>
                      </div>

                      {rep.photoUrl && (
                        <div>
                          <span className="font-bold text-slate-700 dark:text-slate-300 block mb-1.5">{t('attachedImage')}:</span>
                          <img
                            src={rep.photoUrl}
                            alt="Reported condition"
                            onClick={() => setSelectedPhoto(rep.photoUrl)}
                            className="w-36 h-36 object-cover rounded-2xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:opacity-90 transition shadow-md"
                          />
                        </div>
                      )}

                      {advisory && (
                        <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-500/30 rounded-2xl text-amber-900 dark:text-amber-200 space-y-1">
                          <span className="font-black text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                            <span>📋</span>
                            <span>{t('advisoryLabel')}:</span>
                          </span>
                          <p className="leading-relaxed text-slate-700 dark:text-slate-200">{advisory}</p>
                        </div>
                      )}

                      {rep.vetNotes && (
                        <div className="p-4 bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-300 dark:border-cyan-500/30 rounded-2xl text-cyan-900 dark:text-cyan-200 space-y-1">
                          <span className="font-black text-cyan-700 dark:text-cyan-300 flex items-center gap-1.5">
                            <span>👨‍⚕️</span>
                            <span>{t('vetNotesLabel')}:</span>
                          </span>
                          <p className="leading-relaxed text-slate-700 dark:text-slate-200">{rep.vetNotes}</p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {selectedPhoto && (
          <div
            onClick={() => setSelectedPhoto(null)}
            className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-50 cursor-pointer"
          >
            <div className="max-w-lg w-full bg-white dark:bg-[#061A14] rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-700 shadow-2xl p-2">
              <img src={selectedPhoto} alt="Zoomed view" className="w-full h-auto rounded-2xl max-h-[75vh] object-contain" />
              <p className="text-center text-xs text-slate-500 dark:text-slate-400 py-2">{t('tapToDismiss')}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
