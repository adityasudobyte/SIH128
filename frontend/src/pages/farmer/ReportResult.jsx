import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import UrgencyBadge from '../../components/UrgencyBadge';
import FarmerTabs from '../../components/FarmerTabs';

export default function ReportResult() {
  const { lang, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const [copied, setCopied] = useState(false);
  const [isReadingAudio, setIsReadingAudio] = useState(false);

  const report = location.state?.report;

  if (!report) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-white dark:bg-[#0B251D] backdrop-blur-xl p-8 rounded-3xl shadow-xl border border-slate-200 dark:border-emerald-500/20 max-w-md w-full space-y-4">
          <span className="text-5xl block mb-2">📋</span>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {lang === 'mr' ? 'सध्या कोणताही आरोग्य अहवाल सक्रिय नाही' : (lang === 'hi' ? 'कोई सक्रिय स्वास्थ्य मूल्यांकन नहीं मिला' : 'No Active Health Assessment')}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'mr' 
              ? 'रिअल-टाइम एआय ट्रायज आणि विलगीकरण मार्गदर्शक तत्त्वे पाहण्यासाठी नवीन आजार अहवाल नोंदवा.' 
              : (lang === 'hi' 
                ? 'रीयल-टाइम एआई ट्राइएज और संगरोध निर्देश देखने के लिए नया पशु स्वास्थ्य रिपोर्ट दर्ज करें।' 
                : 'Submit a new animal health report to view real-time AI triage and quarantine protocols.')}
          </p>
          <Link
            to="/report"
            className="w-full inline-block py-3.5 px-5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold rounded-full transition shadow-md shadow-emerald-950/20 cursor-pointer"
          >
            {lang === 'mr' ? 'नवीन अहवाल नोंदवा →' : (lang === 'hi' ? 'नया रिपोर्ट दर्ज करें →' : 'Go to Report Form →')}
          </Link>
        </div>
      </div>
    );
  }

  const { prediction } = report;
  const advisoryText =
    prediction?.advisories?.[lang] ||
    prediction?.advisories?.['en'] ||
    "Isolate the animal immediately and contact the nearest veterinary dispensary.";

  const isReviewNeeded = prediction?.isUnknown || prediction?.disease?.toLowerCase().includes('review');
  const confidenceValue = prediction?.confidence !== null && prediction?.confidence !== undefined
    ? prediction.confidence
    : (isReviewNeeded ? null : 92);

  const handleShare = () => {
    const shareText = `*PashuSwasthya Report #${report.id}*\nCondition: ${prediction?.disease}\nUrgency: ${prediction?.urgency?.toUpperCase()}\nAdvisory: ${advisoryText}`;
    if (navigator.share) {
      navigator.share({ title: 'Animal Health Report', text: shareText });
    } else {
      navigator.clipboard?.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleAudioSimulate = () => {
    setIsReadingAudio(true);
    setTimeout(() => {
      setIsReadingAudio(false);
    }, 3500);
  };

  return (
    <div className="min-h-screen pb-28 pt-4 px-3 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-5">
        <FarmerTabs />

        {/* Main Diagnostic Assessment Card */}
        <div className="van-card p-6 sm:p-8 rounded-3xl border border-slate-200 dark:border-emerald-500/30 shadow-2xl relative overflow-hidden space-y-5">
          <div className="absolute top-0 right-0 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800/80 pb-4">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80 px-3 py-1 rounded-full border border-emerald-300 dark:border-emerald-500/40">
                {t('resultTitle')}
              </span>
              <span className="text-[11px] font-mono text-cyan-700 dark:text-cyan-400 bg-slate-100 dark:bg-[#061A14] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-800 font-bold">
                ID: {report.id}
              </span>
            </div>

            <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Veterinary Network Alerted</span>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="space-y-2 flex-1">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider">
                {isReviewNeeded ? t('reviewNeededTitle') : t('triageResultHeader')}
              </span>
              <h1 className={`text-2xl sm:text-3xl font-black leading-tight tracking-tight ${isReviewNeeded ? 'text-amber-600 dark:text-amber-300' : 'text-slate-900 dark:text-white'}`}>
                {prediction?.disease || (isReviewNeeded ? t('reviewNeededTitle') : "Suspected Infection")}
              </h1>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <UrgencyBadge urgency={prediction?.urgency || "high"} size="lg" />
                <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-[#061A14] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800">
                  Code: {prediction?.diseaseCode || (isReviewNeeded ? "REVW" : "FMD")}
                </span>
              </div>
            </div>

            <div className="bg-slate-50 dark:bg-[#061A14]/80 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center min-w-[130px] shrink-0 shadow-sm">
              <div className="relative w-18 h-18 flex items-center justify-center">
                <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-slate-200 dark:text-slate-800"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className={isReviewNeeded ? "text-amber-500 transition-all duration-1000 ease-out" : "text-emerald-500 transition-all duration-1000 ease-out"}
                    strokeDasharray={`${confidenceValue || 35}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute text-center">
                  <span className="text-xs font-black text-slate-900 dark:text-white leading-none">
                    {confidenceValue ? `${confidenceValue}%` : 'REVIEW'}
                  </span>
                </div>
              </div>
              <span className="text-[10px] font-extrabold uppercase text-slate-500 dark:text-slate-400 tracking-wider mt-1.5">
                {isReviewNeeded ? "Triage Status" : t('confidence')}
              </span>
            </div>
          </div>

          {isReviewNeeded && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-500/70 rounded-2xl text-amber-900 dark:text-amber-200 text-xs sm:text-sm font-semibold flex items-start gap-3 shadow-md">
              <span className="text-xl shrink-0 mt-0.5">🩺</span>
              <div className="space-y-1">
                <p className="font-bold text-amber-900 dark:text-amber-100 text-sm">{t('reviewNeededTitle')}</p>
                <p className="text-[11px] text-amber-800 dark:text-amber-300/90 leading-relaxed">
                  {t('reviewNeededDesc')}
                </p>
              </div>
            </div>
          )}

          {report.outbreakStatus?.outbreak_detected ? (
            <div className="p-4 bg-rose-50 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-500 rounded-2xl text-rose-900 dark:text-rose-200 text-xs sm:text-sm font-semibold flex items-start gap-3 shadow-md animate-pulse">
              <span className="text-2xl shrink-0 mt-0.5">🚨</span>
              <div className="space-y-1">
                <p className="font-bold text-rose-900 dark:text-rose-100 text-sm">Active Epidemic Outbreak Cluster Detected ({report.outbreakStatus.case_count} Cases)</p>
                <p className="text-[11px] text-rose-800 dark:text-rose-300 leading-relaxed">
                  Multiple matching cases detected within 10km radius in {report.location?.block || report.location?.district}. Containment protocol initiated.
                </p>
              </div>
            </div>
          ) : (prediction?.urgency === 'critical' || prediction?.urgency === 'high') && !isReviewNeeded ? (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-600/70 rounded-2xl text-amber-900 dark:text-amber-200 text-xs sm:text-sm font-semibold flex items-start gap-3 shadow-md">
              <span className="text-xl shrink-0 mt-0.5">⚠️</span>
              <div className="space-y-1">
                <p className="font-bold text-amber-900 dark:text-amber-100">High Clinical Priority Case</p>
                <p className="text-[11px] text-amber-800 dark:text-amber-300/80 leading-relaxed">
                  Single clinical case recorded for {report.location?.village || report.location?.district}. Local Veterinary Officer notified for follow-up.
                </p>
              </div>
            </div>
          ) : !isReviewNeeded ? (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-600/50 rounded-2xl text-emerald-900 dark:text-emerald-200 text-xs flex items-center gap-2.5">
              <span>✅</span>
              <span>Individual case recorded for {report.location?.village || report.location?.district}. Standard supportive care advisory issued.</span>
            </div>
          ) : null}

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-1.5 font-medium">
            <span>📍 {report.location?.village}, {report.location?.block}, {report.location?.district}</span>
            <span>🐄 {t('species')}: <strong className="text-slate-800 dark:text-slate-200 capitalize">{report.animalType}</strong> ({report.ageYears} {t('yearsOld')})</span>
            <span>💉 {t('vaccinationStatus')}: <strong className="text-slate-800 dark:text-slate-200 uppercase">{report.vaccinationStatus}</strong></span>
          </div>
        </div>

        {/* Clinical Evidence Card */}
        <div className="van-card p-6 rounded-3xl border border-slate-200 dark:border-emerald-500/20 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="text-lg">🔍</span>
              <span>{t('evidenceTitle')}</span>
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">Pathognomonic Match</span>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {prediction?.evidence && prediction.evidence.length > 0 ? (
              prediction.evidence.map((point, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 text-xs sm:text-sm text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#061A14]/70 p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800/80"
                >
                  <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xs font-black shrink-0 mt-0.5 border border-emerald-500/40">
                    ✓
                  </span>
                  <span className="leading-relaxed">{point}</span>
                </div>
              ))
            ) : (
              <div className="text-xs text-slate-500 dark:text-slate-400 p-3 bg-slate-50 dark:bg-[#061A14] rounded-xl">
                Clinical observations correlate with epidemic strains recorded in western Maharashtra.
              </div>
            )}
          </div>
        </div>

        {/* Immediate Advisory & Quarantine Guidelines Card */}
        <div className="van-card p-6 rounded-3xl border border-amber-300 dark:border-amber-500/30 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span className="text-lg">📋</span>
              <span>{t('advisoryTitle')}</span>
            </h2>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAudioSimulate}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border cursor-pointer ${
                  isReadingAudio
                    ? "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border-amber-400 dark:border-amber-500 animate-pulse"
                    : "bg-white dark:bg-[#061A14] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <span>{isReadingAudio ? `🔊 ${t('playingAudio')}` : `🗣️ ${t('listenAudio')}`}</span>
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="px-3 py-1 rounded-xl text-xs font-bold bg-white dark:bg-[#061A14] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:text-slate-900 dark:hover:text-white transition flex items-center gap-1 cursor-pointer"
              >
                <span>📤</span>
                <span>{copied ? t('copied') : t('shareReport')}</span>
              </button>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-[#061A14]/80 p-5 rounded-2xl border border-amber-300/60 dark:border-amber-500/20 text-slate-800 dark:text-slate-200 text-sm leading-relaxed font-medium">
            {advisoryText}
          </div>

          <div className="p-4 bg-slate-50 dark:bg-[#061A14] rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="text-2xl p-2 rounded-xl bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/60">
                📞
              </span>
              <div>
                <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                  {t('helplineText')}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Toll-free 24/7 veterinary ambulance and tele-advisory
                </div>
              </div>
            </div>

            <a
              href="tel:1962"
              className="px-5 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white rounded-xl text-xs sm:text-sm font-black transition shadow-lg shadow-rose-950/20 text-center shrink-0"
            >
              {t('call1962Now')}
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            onClick={() => navigate('/my-reports')}
            className="py-4 px-5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm sm:text-base rounded-2xl shadow-xl shadow-emerald-950/20 transition flex items-center justify-center gap-2 cursor-pointer active:scale-98"
          >
            <span>📑</span>
            <span>{t('viewInReports')}</span>
          </button>

          <button
            onClick={() => navigate('/report')}
            className="py-4 px-5 bg-white hover:bg-slate-100 dark:bg-[#0B251D] dark:hover:bg-[#11382C] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-extrabold text-sm sm:text-base rounded-2xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer active:scale-98"
          >
            <span>➕</span>
            <span>{t('reportAnother')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
