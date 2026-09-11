import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import UrgencyBadge from '../../components/UrgencyBadge';
import StatusBadge from '../../components/StatusBadge';

const PIPELINE_STAGES = [
  { id: "pending", label: "Pending", stageNum: 1 },
  { id: "reviewed", label: "Reviewed", stageNum: 2 },
  { id: "sample_collected", label: "Sample Collected", stageNum: 3 },
  { id: "awaiting_lab_report", label: "Lab Referred", stageNum: 4 },
  { id: "lab_report_received", label: "Lab Report Received", stageNum: 5 },
  { id: "resolved", label: "Escalated / Resolved", stageNum: 6 }
];

function getStageIndex(rawStatus) {
  const norm = (rawStatus || 'pending').toLowerCase();
  if (norm.includes('resolved') || norm.includes('treated') || norm.includes('escalated')) return 5;
  if (norm.includes('lab_report_received') || norm.includes('lab_confirmed') || norm.includes('received')) return 4;
  if (norm.includes('awaiting_lab_report') || norm.includes('lab_referred') || norm.includes('referred')) return 3;
  if (norm.includes('sample_collected') || norm.includes('sample')) return 2;
  if (norm.includes('reviewed')) return 1;
  return 0;
}

export default function CaseDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [vetNotes, setVetNotes] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [smsSent, setSmsSent] = useState(false);
  const [error, setError] = useState(null);

  const [activeModal, setActiveModal] = useState(null); 
  const [activeOutbreak, setActiveOutbreak] = useState(null);

  const [sampleForm, setSampleForm] = useState({
    sample_id: '',
    sample_type: 'oral_lesion_swab',
    notes: ''
  });

  const [referralForm, setReferralForm] = useState({
    lab_name: 'District Veterinary Diagnostic Laboratory',
    referral_number: '',
    notes: ''
  });

  const [resultForm, setResultForm] = useState({
    lab_result: 'positive',
    confirmed_disease: '',
    test_method: 'RT-PCR Assay',
    result_notes: ''
  });

  const loadCase = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getReportById(id);
      if (data) {
        setReport(data);
        setVetNotes(data.vetNotes || '');
        
        setSampleForm({
          sample_id: data.sampleId || `SMP-2026-${String(data.dbId || id).padStart(4, '0')}`,
          sample_type: data.sampleType || 'oral_lesion_swab',
          notes: ''
        });
        setReferralForm({
          lab_name: data.labName || 'District Veterinary Diagnostic Laboratory',
          referral_number: data.referralNumber || `REF-2026-${String(data.dbId || id).padStart(4, '0')}`,
          notes: ''
        });
        setResultForm({
          lab_result: data.labResult !== 'pending' ? data.labResult : 'positive',
          confirmed_disease: data.confirmedDisease || (data.prediction?.disease ? data.prediction.disease.toLowerCase().replace(/\s+/g, '_') : 'foot_and_mouth'),
          test_method: 'RT-PCR Assay',
          result_notes: data.resultNotes || ''
        });

        try {
          const obList = await api.getOutbreaks();
          const targetDist = data.location?.district || data.district;
          const targetDisease = (data.confirmedDisease || data.prediction?.disease || '').toLowerCase().replace(/[\s_]/g, '');
          const matchedOb = (obList || []).find(ob => {
            const obDist = (ob.district || '').toLowerCase();
            const obDis = (ob.disease || '').toLowerCase().replace(/[\s_]/g, '');
            return ob.status === 'active' &&
                   targetDist && (obDist.includes(targetDist.toLowerCase()) || targetDist.toLowerCase().includes(obDist)) &&
                   (!targetDisease || targetDisease.includes(obDis) || obDis.includes(targetDisease));
          });
          setActiveOutbreak(matchedOb || null);
        } catch (obErr) {
          console.warn("Outbreak check notice:", obErr);
        }
      } else {
        setError(`No active record exists for Case ID: ${id}`);
      }
    } catch (err) {
      console.error("Error loading case:", err);
      setError(err.message || `Failed to load case #${id} from database.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCase();
  }, [id]);

  const showNotification = (msg) => {
    setSuccessMessage(msg);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      setSuccessMessage('');
    }, 4000);
  };

  const isResolved = Boolean(
    (report?.rawStatus || report?.status || '').toLowerCase().includes('resolved') ||
    (report?.rawStatus || report?.status || '').toLowerCase().includes('treated')
  );
  const isAssigned = Boolean(report?.assignedVetId);
  const isAssignedToMe = isAssigned && user && (
    Number(report.assignedVetId) === Number(user.id) ||
    (report.assignedVetName && user.name && report.assignedVetName.toLowerCase().includes(user.name.toLowerCase()))
  );
  const isAssignedToOther = isAssigned && !isAssignedToMe && user?.role !== 'admin';
  const isUnassigned = !isAssigned;
  
  const canEdit = !isResolved && (isAssignedToMe || user?.role === 'admin');

  const handleClaimCase = async () => {
    if (isResolved) {
      setError("This case is already resolved and closed. It cannot be claimed.");
      return;
    }
    setUpdating(true);
    setError(null);
    try {
      const updated = await api.claimReport(id);
      if (updated) {
        setReport(updated);
        showNotification(`You have taken primary authority as the Attending Veterinarian for Case #${id}.`);
      }
    } catch (err) {
      console.error("Error claiming case:", err);
      setError(err.message || "Failed to claim case authority.");
    } finally {
      setUpdating(false);
    }
  };

  const handleStatusChange = async (targetStageId) => {
    if (isAssignedToOther) {
      setError(`Forbidden: Case is assigned to Dr. ${report.assignedVetName || 'another doctor'}. Only the attending veterinarian or an admin can modify case status.`);
      return;
    }
    setUpdating(true);
    setError(null);
    try {
      const updated = await api.updateReportStatus(id, targetStageId, vetNotes);
      if (updated) {
        setReport(updated);
        showNotification(`Workflow stage updated to "${updated.status}"`);
      }
    } catch (err) {
      console.error("Failed to update status:", err);
      setError(`Status update failed: ${err.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!report) return;
    if (isAssignedToOther) {
      setError(`Forbidden: Case is assigned to Dr. ${report.assignedVetName || 'another doctor'}. You have read-only audit access.`);
      return;
    }
    setUpdating(true);
    setError(null);
    try {
      const updated = await api.updateReportStatus(id, report.rawStatus || report.status, vetNotes);
      if (updated) {
        setReport(updated);
        showNotification("Veterinary clinical notes saved and persisted successfully.");
      }
    } catch (err) {
      console.error("Error saving notes:", err);
      setError(`Saving notes failed: ${err.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleRecordSampleSubmit = async (e) => {
    e.preventDefault();
    setUpdating(true);
    setError(null);
    try {
      const updated = await api.recordLabSample(id, sampleForm);
      setReport(updated);
      setActiveModal(null);
      showNotification(`Sample recorded: ${sampleForm.sample_id} (${sampleForm.sample_type})`);
    } catch (err) {
      console.error("Error recording sample:", err);
      setError(`Sample collection entry failed: ${err.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleRecordReferralSubmit = async (e) => {
    e.preventDefault();
    setUpdating(true);
    setError(null);
    try {
      const updated = await api.recordLabReferral(id, referralForm);
      setReport(updated);
      setActiveModal(null);
      showNotification(`Sample referred to ${referralForm.lab_name} (Ref: ${referralForm.referral_number})`);
    } catch (err) {
      console.error("Error recording referral:", err);
      setError(`Lab referral entry failed: ${err.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleRecordResultSubmit = async (e) => {
    e.preventDefault();
    setUpdating(true);
    setError(null);
    try {
      const notesCombined = resultForm.test_method
        ? `[${resultForm.test_method}] ${resultForm.result_notes}`.trim()
        : resultForm.result_notes;

      const updated = await api.recordLabResult(id, {
        lab_result: resultForm.lab_result,
        confirmed_disease: resultForm.lab_result === 'positive' ? resultForm.confirmed_disease : null,
        result_notes: notesCombined
      });
      if (report && (report.rawStatus === 'resolved' || report.status === 'Resolved')) {
        updated.rawStatus = 'resolved';
        updated.status = 'Resolved';
      }
      setReport(updated);
      setActiveModal(null);
      showNotification(`Official diagnostic result recorded: ${resultForm.lab_result.toUpperCase()}`);
    } catch (err) {
      console.error("Error recording lab result:", err);
      setError(`Lab result entry failed: ${err.message}`);
    } finally {
      setUpdating(false);
    }
  };

  const applyTemplate = (text) => {
    setVetNotes(prev => prev ? `${prev}\n• ${text}` : `• ${text}`);
  };

  const handleSendSMS = async () => {
    if (isAssignedToOther) {
      alert("Access Denied: You cannot dispatch SMS to a farmer for a case assigned to another veterinarian.");
      return;
    }
    try {
      await api.sendFarmerSms({
        report_id: report.dbId || report.id,
        phone: report.farmer?.phone,
        disease: report.confirmedDisease ? report.confirmedDisease.replace(/_/g, ' ').toUpperCase() : report.prediction?.disease,
        advisory: vetNotes || report.prediction?.advisories?.en,
        farmer_name: report.farmer?.name
      });
      setSmsSent(true);
      setTimeout(() => setSmsSent(false), 3000);
    } catch (err) {
      console.warn("SMS dispatch error:", err);
      alert(err.message || "Failed to dispatch SMS advisory.");
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-20 space-y-6 animate-fadeIn">
        <div className="skeleton-shimmer h-28 w-full rounded-3xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            <div className="skeleton-shimmer h-64 w-full rounded-3xl" />
            <div className="skeleton-shimmer h-48 w-full rounded-3xl" />
          </div>
          <div className="space-y-6">
            <div className="skeleton-shimmer h-80 w-full rounded-3xl" />
            <div className="skeleton-shimmer h-40 w-full rounded-3xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen pb-20">
        <div className="max-w-md mx-auto my-16 bg-slate-900/90 p-8 rounded-3xl border border-slate-800 text-center space-y-4 shadow-xl">
          <span className="text-4xl block">🔍</span>
          <h2 className="text-lg font-bold text-white">Case Not Found</h2>
          <p className="text-xs text-rose-300 font-medium">{error || `No active record exists for Case ID: ${id}`}</p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={loadCase}
              className="py-2.5 px-5 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-xl text-xs cursor-pointer"
            >
              🔄 Retry Fetch
            </button>
            <Link to="/cases" className="py-2.5 px-5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold rounded-xl text-xs">
              ← Back to Caseload
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { prediction } = report;
  const currentStageIndex = getStageIndex(report.rawStatus || report.status);
  const labResult = (report.labResult || 'pending').toLowerCase();

  return (
    <div className="min-h-screen pb-20">
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">

        {error && (
          <div className="p-4 bg-rose-950/90 border border-rose-600/90 text-rose-200 rounded-2xl text-xs font-bold flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-2">
              <span className="text-base">⚠️</span>
              <span>{error}</span>
            </div>
            <button onClick={() => setError(null)} className="text-rose-400 hover:text-white text-sm">✕</button>
          </div>
        )}

        {saveSuccess && (
          <div className="p-4 bg-emerald-950/90 border border-emerald-500 text-emerald-200 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-lg animate-fade-in">
            <span className="text-base">✓</span>
            <span>{successMessage || "Operation completed and saved to PostgreSQL."}</span>
          </div>
        )}

        {/* Case Header Card */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 van-card p-5 shadow-sm">
          <div className="flex items-start sm:items-center gap-3">
            <button
              onClick={() => navigate('/cases')}
              className="p-2.5 bg-slate-100 dark:bg-[#061A14] hover:bg-slate-200 dark:hover:bg-[#0B251D] text-slate-700 dark:text-slate-300 rounded-xl border border-slate-200 dark:border-emerald-500/20 transition cursor-pointer shrink-0 mt-1 sm:mt-0"
              title="Back to Caseload"
            >
              ←
            </button>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-md border border-emerald-500/30">
                  {report.id}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Logged: {new Date(report.createdAt).toLocaleString('en-IN')}
                </span>
                <span className="text-[11px] text-slate-600 dark:text-slate-300 font-semibold bg-slate-100 dark:bg-[#061A14] px-2 py-0.5 rounded-md border border-slate-200 dark:border-emerald-500/20">
                  Sector: {report.location?.district}
                </span>
              </div>
              <div className="mt-1">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
                  Suspected AI Triage:
                </span>
                <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>{prediction?.disease}</span>
                  {report.confirmedDisease && String(report.confirmedDisease).toLowerCase() !== 'unconfirmed' && (
                    <span className="text-xs px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1 shadow-xs">
                      <span>✓</span> Confirmed: {report.confirmedDisease.replace(/_/g, ' ').toUpperCase()}
                    </span>
                  )}
                </h1>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0 flex-wrap">
            {(() => {
              const caseLat = Number(report.location?.lat) || Number(report.latitude) || (report.location?.district?.toLowerCase().includes('howrah') ? 22.5958 : 18.3975);
              const caseLng = Number(report.location?.lng) || Number(report.longitude) || (report.location?.district?.toLowerCase().includes('howrah') ? 88.2636 : 74.0970);
              return (
                <Link
                  to={`/map?caseId=${encodeURIComponent(report.id || id)}&lat=${caseLat}&lng=${caseLng}`}
                  className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                  title="Locate case on GIS Map"
                >
                  <span>📍</span>
                  <span>GIS Map</span>
                </Link>
              );
            })()}
            <UrgencyBadge urgency={prediction?.urgency} status={report.status} size="md" />
            <StatusBadge status={report.status} size="md" />
          </div>
        </div>

        {/* Clinical Authority Status Card */}
        <div className={`p-4 sm:p-5 rounded-3xl border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
          isResolved
            ? "bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-500/60 text-emerald-900 dark:text-emerald-200"
            : isUnassigned
            ? "bg-amber-50/90 dark:bg-amber-950/40 border-amber-300 dark:border-amber-500/60 text-amber-950 dark:text-amber-200"
            : isAssignedToMe
            ? "bg-emerald-50/90 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-500/60 text-emerald-950 dark:text-emerald-200"
            : "bg-slate-50 dark:bg-[#061A14] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
        }`}>
          <div className="flex items-center gap-3.5">
            <span className="text-3xl">
              {isResolved ? "✅" : isUnassigned ? "⚠️" : isAssignedToMe ? "🛡️" : "🔒"}
            </span>
            <div>
              <div className="flex items-center gap-2 font-black text-sm text-slate-900 dark:text-white">
                <span>
                  {isResolved
                    ? `Case Closed & Resolved (${report.assignedVetName ? `Attended by Dr. ${report.assignedVetName}` : 'Finalized'})`
                    : isUnassigned
                    ? "Case Status: Open & Unassigned"
                    : isAssignedToMe
                    ? "You are the Primary Attending Veterinarian"
                    : `Attending Doctor: Dr. ${report.assignedVetName || 'Assigned Officer'}`}
                </span>
                {report.assignedAt && (
                  <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                    (Claimed {new Date(report.assignedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                {isResolved
                  ? "This case is officially resolved and closed. All clinical records, samples, and results are permanently archived in read-only mode."
                  : isUnassigned
                  ? "No veterinarian has claimed authority yet. Claim this case to lead clinical diagnosis, sample collection, and treatment."
                  : isAssignedToMe
                  ? "You have full clinical write authority over diagnosis, lab referrals, and case resolution."
                  : `Dr. ${report.assignedVetName || 'Another doctor'} holds primary medical authority. You are viewing in read-only audit mode.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-start md:self-auto">
            {isResolved ? (
              <span className="px-3.5 py-1.5 bg-emerald-100 dark:bg-emerald-950 border border-emerald-400 dark:border-emerald-500/80 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs">
                <span>✓</span> Resolved & Locked
              </span>
            ) : isUnassigned ? (
              <button
                type="button"
                disabled={updating}
                onClick={handleClaimCase}
                className="px-4 py-2 bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white rounded-xl text-xs font-black transition shadow-md cursor-pointer flex items-center gap-2"
              >
                <span>✋</span>
                <span>{updating ? "Claiming..." : "Claim Case (Take Authority)"}</span>
              </button>
            ) : isAssignedToMe ? (
              <span className="px-3 py-1.5 bg-emerald-100 dark:bg-emerald-950 border border-emerald-400 dark:border-emerald-500/80 text-emerald-800 dark:text-emerald-300 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs">
                <span>✓</span> Authority Active
              </span>
            ) : (
              <span className="px-3 py-1.5 bg-slate-100 dark:bg-[#061A14] border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 rounded-xl text-xs font-semibold flex items-center gap-1.5">
                <span>🔒</span> Read-Only Mode (Dr. {report.assignedVetName?.split(' ')[0] || 'Assigned'})
              </span>
            )}
          </div>
        </div>

        {/* 6-Stage Pipeline Interactive Stepper */}
        <div className="van-card p-5 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <span className="text-xs font-black uppercase text-emerald-600 dark:text-emerald-400 tracking-wider flex items-center gap-2">
              <span>⚡</span>
              <span>Veterinary Outbreak Response Pipeline (6 Stages)</span>
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Active Stage: <strong className="text-slate-900 dark:text-white">{report.status}</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {PIPELINE_STAGES.map((stage, idx) => {
              const isCurrent = idx === currentStageIndex;
              const isPast = idx < currentStageIndex;
              const isFuture = idx > currentStageIndex;

              return (
                <button
                  key={stage.id}
                  type="button"
                  disabled={updating || isCurrent || isPast || !canEdit || isResolved || isAssignedToOther}
                  onClick={() => {
                    if (isFuture && canEdit && !isResolved) {
                      handleStatusChange(stage.id);
                    }
                  }}
                  className={`p-3 rounded-2xl border text-center transition-all text-xs font-bold relative flex flex-col justify-center min-h-[64px] ${
                    isCurrent
                      ? "bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-900/30 ring-2 ring-emerald-500/40 cursor-default"
                      : isPast
                      ? "bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800/60 cursor-not-allowed"
                      : !canEdit || isResolved || isAssignedToOther
                      ? "bg-slate-50 dark:bg-[#061A14]/40 text-slate-400 dark:text-slate-600 border-slate-200 dark:border-slate-800 cursor-not-allowed opacity-60"
                      : "bg-white dark:bg-[#061A14] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-emerald-500/20 hover:border-emerald-500 hover:text-emerald-600 cursor-pointer shadow-xs"
                  }`}
                  title={
                    isResolved
                      ? "Case is closed and resolved. Stages cannot be altered."
                      : isAssignedToOther
                      ? `Locked: Case is supervised by Dr. ${report.assignedVetName}`
                      : isPast
                      ? `Stage ${stage.stageNum} completed. Cannot retrogress backward.`
                      : isCurrent
                      ? `Stage ${stage.stageNum} currently active`
                      : `Advance workflow forward to Stage ${stage.stageNum}: ${stage.label}`
                  }
                >
                  <div className="text-[10px] text-slate-400 font-semibold mb-0.5">
                    Stage {stage.stageNum} {isPast ? "✓" : ""}
                  </div>
                  <div className="truncate text-xs">{stage.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recommended Action Card */}
        <div className="van-card p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 border-emerald-500/30">
          <div className="space-y-0.5">
            <span className="text-[10px] uppercase tracking-wider font-extrabold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <span>🎯</span> Recommended Next Clinical Action
            </span>
            <p className="text-xs text-slate-700 dark:text-slate-200 font-medium">
              {isResolved && "Case response completed. Animal recovered / treated and case officially resolved. Records are permanently archived in read-only view."}
              {!isResolved && isAssignedToOther && `Case is under active investigation by Dr. ${report.assignedVetName}. You are in read-only audit mode.`}
              {!isResolved && !isAssignedToOther && isUnassigned && "Case is open. Click 'Claim Case' to begin clinical triage."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 0 && "Report is pending review. Mark the case as clinically reviewed."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 1 && "Case is reviewed. Collect clinical sample for diagnostic testing."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 2 && "Sample is collected. Refer sample to an accredited animal diagnostic laboratory."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 3 && "Sample dispatched. Awaiting test report from the diagnostic laboratory."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 4 && labResult === 'positive' && "Official report is POSITIVE. Prescribe treatment to resolve case, or escalate if part of an epidemic cluster."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 4 && labResult === 'negative' && "Official report is NEGATIVE. Disease ruled out. Monitor animal or resolve case."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 4 && labResult === 'inconclusive' && "Official report is INCONCLUSIVE. Collect repeat sample or escalate for reference testing."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 4 && labResult === 'pending' && "Record diagnostic test result (Positive / Negative / Inconclusive)."}
              {!isResolved && !isAssignedToOther && (report.rawStatus?.toLowerCase() === 'escalated' || report.status?.toLowerCase() === 'escalated') && "Outbreak actively escalated to Rapid Response Task Force under ring containment protocol."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto shrink-0">
            {isResolved ? (
              <span className="px-4 py-2 bg-emerald-100 dark:bg-emerald-950 border border-emerald-400 dark:border-emerald-500/80 text-emerald-800 dark:text-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs">
                <span>✓</span> Case Closed & Resolved (Read-Only)
              </span>
            ) : isAssignedToOther ? (
              <span className="px-3.5 py-2 bg-slate-100 dark:bg-[#061A14] border border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-400 rounded-xl text-xs font-semibold flex items-center gap-1.5">
                <span>🔒</span> Supervised by Dr. {report.assignedVetName?.split(' ')[0] || 'Another Doctor'} (Read-Only)
              </span>
            ) : isUnassigned ? (
              <button
                type="button"
                disabled={updating}
                onClick={handleClaimCase}
                className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <span>✋</span> Claim Case to Take Action
              </button>
            ) : (
              <>
                {currentStageIndex === 0 && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleStatusChange('reviewed')}
                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <span>📋</span> Mark Case Reviewed
                  </button>
                )}

                {currentStageIndex === 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveModal('sample')}
                    className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    <span>🧪</span> Record Clinical Sample
                  </button>
                )}

                {currentStageIndex === 2 && (
                  <button
                    type="button"
                    onClick={() => setActiveModal('referral')}
                    className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    <span>📤</span> Refer to Diagnostic Lab
                  </button>
                )}

                {(currentStageIndex === 3 || currentStageIndex === 4) && (
                  <button
                    type="button"
                    onClick={() => setActiveModal('result')}
                    className="px-4 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    <span>🔬</span> Record / Update Lab Report
                  </button>
                )}

                {currentStageIndex === 4 && labResult === 'positive' && (
                  <>
                    <button
                      type="button"
                      disabled={updating}
                      onClick={() => handleStatusChange('resolved')}
                      className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center gap-1.5 shadow-emerald-950/50"
                      title="Mark this positive animal as treated, quarantined, and recovered"
                    >
                      <span>✅</span> Mark Animal Treated (Resolve Case)
                    </button>

                    {activeOutbreak ? (
                      <Link
                        to={`/cases?clusterDistrict=${encodeURIComponent(activeOutbreak.district || '')}&clusterDisease=${encodeURIComponent(activeOutbreak.disease || '')}`}
                        className="px-3.5 py-2.5 bg-rose-50 dark:bg-rose-950/80 hover:bg-rose-100 dark:hover:bg-rose-900 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-700/70 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                        title={`This animal is located within an active spatial outbreak cluster (${activeOutbreak.casesCount} cases). View cluster cases.`}
                      >
                        <span>⚠️</span> Active Outbreak Cluster ({activeOutbreak.casesCount} Cases) →
                      </Link>
                    ) : (
                      <span className="px-3 py-2 bg-slate-100 dark:bg-[#061A14] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 rounded-xl text-[11px] font-medium flex items-center gap-1.5">
                        <span>ℹ️</span> Single Isolated Case. Routine isolation & clinical treatment.
                      </span>
                    )}
                  </>
                )}

                {currentStageIndex === 4 && labResult === 'negative' && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleStatusChange('resolved')}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center gap-1.5"
                  >
                    <span>✅</span> Resolve (Ruled Out)
                  </button>
                )}

                {(report.rawStatus?.toLowerCase() === 'escalated' || report.status?.toLowerCase() === 'escalated') && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleStatusChange('resolved')}
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer flex items-center gap-1.5 shadow-emerald-950/50"
                  >
                    <span>✅</span> Mark Outbreak Resolved
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Laboratory Diagnostic Report Card */}
        <div className="van-card p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-emerald-500/15 pb-4">
            <div className="flex items-center gap-2.5">
              <span className="text-xl">🔬</span>
              <div>
                <h2 className="text-base font-black text-slate-900 dark:text-white">Laboratory Diagnostic Report Card</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Separated diagnostic report validation from operational response status
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {labResult === 'positive' && (
                <span className="px-3.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/90 border border-rose-400 dark:border-rose-600 text-rose-700 dark:text-rose-300 font-extrabold text-xs flex items-center gap-1.5 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                  POSITIVE (CONFIRMED)
                </span>
              )}
              {labResult === 'negative' && (
                <span className="px-3.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/90 border border-emerald-400 dark:border-emerald-600 text-emerald-700 dark:text-emerald-300 font-extrabold text-xs flex items-center gap-1.5 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  NEGATIVE (RULED OUT)
                </span>
              )}
              {labResult === 'inconclusive' && (
                <span className="px-3.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/90 border border-amber-400 dark:border-amber-600 text-amber-800 dark:text-amber-300 font-extrabold text-xs flex items-center gap-1.5 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  INCONCLUSIVE (REPEAT)
                </span>
              )}
              {labResult === 'pending' && (
                <span className="px-3.5 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/90 border border-teal-400 dark:border-teal-700 text-teal-800 dark:text-teal-300 font-extrabold text-xs flex items-center gap-1.5 shadow-xs">
                  <span className="w-2 h-2 rounded-full bg-teal-500 animate-ping"></span>
                  AWAITING RESULT
                </span>
              )}

              {!canEdit || isResolved || isAssignedToOther ? (
                <span className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#061A14] text-slate-500 text-xs font-semibold flex items-center gap-1">
                  <span>🔒</span> {isResolved ? "Results Archived" : `Attended by Dr. ${report.assignedVetName?.split(' ')[0] || 'Vet'}`}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveModal('result')}
                  className="px-3 py-1.5 rounded-xl border text-xs font-bold transition flex items-center gap-1 bg-slate-100 dark:bg-[#061A14] hover:bg-slate-200 dark:hover:bg-[#0B251D] text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 cursor-pointer"
                  title="Edit official laboratory diagnostic result"
                >
                  ✏️ Edit Result
                </button>
              )}
            </div>
          </div>

          {labResult === 'positive' && (
            <div className="p-3.5 bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800/80 rounded-2xl text-xs text-rose-800 dark:text-rose-200 space-y-1">
              <div className="font-black text-rose-900 dark:text-rose-300 flex items-center gap-2">
                <span>⚠️</span>
                <span>Confirmed Pathogen: {(report.confirmedDisease || prediction?.disease || 'Infection').replace(/_/g, ' ').toUpperCase()}</span>
              </div>
              <p className="text-[11px] text-rose-800/80 dark:text-rose-300/80">
                Official diagnostic assay verified infection. Immediate ring vaccination and quarantine containment protocol in effect.
              </p>
            </div>
          )}

          {labResult === 'negative' && (
            <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800/80 rounded-2xl text-xs text-emerald-800 dark:text-emerald-200 space-y-1">
              <div className="font-black text-emerald-900 dark:text-emerald-300 flex items-center gap-2">
                <span>✓</span>
                <span>Suspected Pathogen Ruled Out</span>
              </div>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                Diagnostic test was negative. Advise farmer to isolate and monitor for non-infectious metabolic or nutritional etiology.
              </p>
            </div>
          )}

          {labResult === 'inconclusive' && (
            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800/80 rounded-2xl text-xs text-amber-900 dark:text-amber-200 space-y-1">
              <div className="font-black text-amber-900 dark:text-amber-300 flex items-center gap-2">
                <span>⚠️</span>
                <span>Indeterminate Laboratory Result</span>
              </div>
              <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                Sample quantity or viability insufficient. Immediate secondary sample collection or reference referral recommended.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
              <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Sample Reference</span>
              <span className="font-mono font-extrabold text-emerald-600 dark:text-emerald-400">{report.sampleId || "Not Collected"}</span>
            </div>

            <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
              <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Sample Type</span>
              <span className="font-extrabold text-slate-900 dark:text-white capitalize">{report.sampleType ? report.sampleType.replace(/_/g, ' ') : "—"}</span>
            </div>

            <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
              <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Collection Date & Officer</span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {report.collectionDate ? new Date(report.collectionDate).toLocaleDateString('en-IN') : "—"}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">{report.assignedVetName || report.collectedByName || "Attending Vet"}</span>
            </div>

            <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
              <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Diagnostic Laboratory</span>
              <span className="font-extrabold text-emerald-700 dark:text-emerald-400 truncate block">{report.labName || "Not Referred"}</span>
            </div>

            <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
              <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Referral Number</span>
              <span className="font-mono font-extrabold text-slate-700 dark:text-slate-300">{report.referralNumber || "—"}</span>
            </div>

            <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
              <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Referral Date</span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {report.referralDate ? new Date(report.referralDate).toLocaleDateString('en-IN') : "—"}
              </span>
            </div>

            <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
              <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Result Received Date</span>
              <span className="font-extrabold text-slate-900 dark:text-white">
                {report.resultDate ? new Date(report.resultDate).toLocaleDateString('en-IN') : "Awaiting"}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate">Verified by: {report.assignedVetName || report.enteredByName || "Attending Doctor"}</span>
            </div>

            <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
              <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Confirmed Disease</span>
              <span className="font-extrabold text-rose-600 dark:text-rose-400 capitalize">
                {report.confirmedDisease ? report.confirmedDisease.replace(/_/g, ' ') : "None"}
              </span>
            </div>
          </div>

          {report.resultNotes && (
            <div className="p-3.5 bg-slate-50 dark:bg-[#061A14] rounded-2xl border border-slate-200/80 dark:border-emerald-500/15 space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">Laboratory Interpretation & Vet Findings:</span>
              <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-medium">{report.resultNotes}</p>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          <div className="lg:col-span-2 space-y-6">

            {/* Animal Biometrics Card */}
            <div className="van-card p-6 shadow-sm space-y-4">
              <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>🐄</span>
                <span>Animal Biometrics & Owner Profile</span>
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
                  <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Species</span>
                  <span className="font-extrabold text-slate-900 dark:text-white capitalize">{report.animalType}</span>
                </div>
                <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
                  <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Animal Age</span>
                  <span className="font-extrabold text-slate-900 dark:text-white">{report.ageYears !== null ? `${report.ageYears} Years` : "Not specified"}</span>
                </div>
                <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
                  <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Onset Duration</span>
                  <span className="font-extrabold text-slate-900 dark:text-white">{report.daysSinceOnset} Days</span>
                </div>
                <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
                  <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Vaccinated</span>
                  <span className="font-extrabold text-slate-900 dark:text-white uppercase">{report.vaccinationStatus}</span>
                </div>
                <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
                  <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Farmer Name</span>
                  <span className="font-extrabold text-slate-900 dark:text-white">{report.farmer?.name || "Local Farmer"}</span>
                </div>
                <div className="bg-slate-50 dark:bg-[#061A14] p-3 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15">
                  <span className="text-slate-500 dark:text-slate-400 block uppercase text-[10px] font-bold">Contact Phone</span>
                  <span className="font-extrabold text-emerald-700 dark:text-emerald-400 font-mono">{report.farmer?.phone || "—"}</span>
                </div>
              </div>

              {report.photoUrl && (
                <div className="pt-2">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-2">Attached Field Lesion Photo:</span>
                  <img
                    src={report.photoUrl}
                    alt="Clinical condition"
                    className="w-full h-52 object-cover rounded-2xl border border-slate-200 dark:border-emerald-500/20 shadow-md"
                  />
                </div>
              )}
            </div>

            {/* Observed Symptoms & AI Diagnostic Insights */}
            <div className="van-card p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-emerald-500/15 pb-3">
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <span>🔬</span>
                  <span>Observed Clinical Symptoms & AI Diagnostic Insights</span>
                </h2>
                <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                  Clinical Decision Grounding
                </span>
              </div>

              <div>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block mb-2">Verified Clinical Symptoms:</span>
                <div className="flex flex-wrap gap-2">
                  {report.symptoms?.map(s => (
                    <span
                      key={s}
                      className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-[#061A14] border border-slate-200/80 dark:border-emerald-500/20 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 shadow-xs"
                    >
                      <span className="text-emerald-600 dark:text-emerald-400">✓</span>
                      <span>{s.replace(/_/g, ' ')}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* 3 Dynamic, High-Impact Clinical Insight Cards with Visual Hierarchy */}
              <div className="pt-2 border-t border-slate-200 dark:border-emerald-500/15 space-y-3">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 block">Etiological & Epizootic Synthesis:</span>
                
                <div className="grid grid-cols-1 gap-3">
                  {/* Card 1: Primary Syndromic Signature */}
                  <div className="p-4 bg-teal-50/70 dark:bg-teal-950/30 rounded-2xl border border-teal-200 dark:border-teal-500/30 space-y-1.5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                        <span>🧬</span> 1. Primary Syndromic Signature
                      </span>
                      <span className="text-[10px] font-mono font-bold text-teal-700 dark:text-teal-400 uppercase">
                        Pathognomonic
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                      {prediction?.evidence?.[0] ||
                        `Presentation of ${report.symptoms?.slice(0, 3).map(s => s.replace(/_/g, ' ')).join(', ')} consistent with acute ${prediction?.disease || 'pathogen'} syndromic profile.`}
                    </p>
                  </div>

                  {/* Card 2: Transmission & Contagion Velocity */}
                  <div className="p-4 bg-amber-50/70 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-500/30 space-y-1.5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                        <span>⚡</span> 2. Transmission & Contagion Velocity
                      </span>
                      <span className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400 uppercase">
                        {prediction?.urgency || 'Elevated'} Risk
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                      {prediction?.evidence?.[1] ||
                        (prediction?.urgency === 'critical'
                          ? "Ultra-high aerosol, droplet, and direct-contact contagion rate across susceptible bovine populations."
                          : "High localized transmission potential within herd boundaries; rapid interdigital and mucous shedding.")}
                    </p>
                  </div>

                  {/* Card 3: Recommended Biosafety Directive */}
                  <div className="p-4 bg-emerald-50/70 dark:bg-emerald-950/30 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 space-y-1.5 shadow-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                        <span>🛡️</span> 3. Recommended Biosafety Directive
                      </span>
                      <span className="text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                        Protocol Enforced
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                      {prediction?.evidence?.[2] ||
                        report.advisories?.en ||
                        "Enforce strict physical isolation, restrict animal transit within 5km cordon, and initiate immediate ring vaccination of adjacent herds."}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Audit Trail Card */}
            <div className="van-card p-6 shadow-sm space-y-4">
              <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>📜</span>
                <span>Response Audit Trail & Transition Log</span>
              </h2>

              <div className="space-y-3">
                {report.events && report.events.length > 0 ? (
                  report.events.map((ev, idx) => (
                    <div key={ev.id || idx} className="p-3.5 bg-slate-50 dark:bg-[#061A14] rounded-2xl border border-slate-200/80 dark:border-emerald-500/15 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-400 font-mono text-[10px] font-bold uppercase">
                            {ev.event_type.replace(/_/g, ' ')}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white">
                            {ev.from_status ? `${ev.from_status} → ${ev.to_status}` : ev.to_status}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400">
                          {new Date(ev.created_at).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 text-[11px]">{ev.notes}</p>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold">
                        Actor: {ev.actor_name || "System"} {ev.actor_role ? `(${ev.actor_role})` : ""}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 bg-slate-50 dark:bg-[#061A14] rounded-2xl border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
                    Case initiated under Initial Syndromic Ingestion. Transition events will log here automatically.
                  </div>
                )}
              </div>
            </div>

          </div>

          <div className="space-y-6">

            {/* Geospatial Intelligence Card */}
            <div className="van-card p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>📍</span>
                <span>Geospatial Intelligence</span>
              </h3>

              <div className="bg-slate-50 dark:bg-[#061A14] p-4 rounded-2xl border border-slate-200/80 dark:border-emerald-500/15 space-y-2 text-xs">
                <div><strong className="text-slate-600 dark:text-slate-400">Village:</strong> <span className="font-semibold text-slate-900 dark:text-white">{report.location?.village}</span></div>
                <div><strong className="text-slate-600 dark:text-slate-400">Block / Taluka:</strong> <span className="font-semibold text-slate-900 dark:text-white">{report.location?.block}</span></div>
                <div><strong className="text-slate-600 dark:text-slate-400">District:</strong> <span className="font-semibold text-slate-900 dark:text-white">{report.location?.district}</span></div>
                <div className="font-mono text-emerald-700 dark:text-emerald-400 text-[11px] font-bold">
                  Coordinates: {report.location?.lat}, {report.location?.lng}
                </div>
              </div>

              {(() => {
                const caseLat = Number(report.location?.lat) || Number(report.latitude) || (report.location?.district?.toLowerCase().includes('howrah') ? 22.5958 : 18.3975);
                const caseLng = Number(report.location?.lng) || Number(report.longitude) || (report.location?.district?.toLowerCase().includes('howrah') ? 88.2636 : 74.0970);
                const targetUrl = `/map?caseId=${encodeURIComponent(report.id || id)}&lat=${caseLat}&lng=${caseLng}`;

                return (
                  <Link
                    to={targetUrl}
                    className="w-full py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-2 cursor-pointer shadow-xs group"
                  >
                    <span>📍</span>
                    <span>Inspect Case on GIS Map</span>
                    <span className="group-hover:translate-x-0.5 transition-transform">→</span>
                  </Link>
                );
              })()}
            </div>

            {/* Clinical Notes Card */}
            <div className="van-card p-5 shadow-sm space-y-3.5">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>👨‍⚕️</span>
                <span>Clinical Notes & Farmer Advisory</span>
              </h3>

              <div className="space-y-1.5">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block font-semibold">Insert Quick Action:</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Clinical sample collected and dispatched to DIL",
                    "Ring vaccination protocol recommended in 3 km zone",
                    "Farmer advised strict shed isolation & disinfection",
                    "Supportive antiseptic mouthwash prescribed"
                  ].map(tpl => (
                    <button
                      key={tpl}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => canEdit && applyTemplate(tpl)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition ${
                        !canEdit
                          ? "bg-slate-100 dark:bg-[#061A14]/40 text-slate-400 dark:text-slate-600 border border-slate-200 dark:border-slate-800 cursor-not-allowed opacity-50"
                          : "bg-slate-50 dark:bg-[#061A14] hover:bg-slate-100 dark:hover:bg-[#0B251D] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-emerald-500/20 cursor-pointer"
                      }`}
                    >
                      + {tpl}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={5}
                value={vetNotes}
                disabled={!canEdit}
                onChange={(e) => setVetNotes(e.target.value)}
                placeholder={
                  isResolved
                    ? "Case is closed and resolved. Clinical notes are archived in read-only mode."
                    : isAssignedToOther
                    ? `Case is assigned to Dr. ${report.assignedVetName}. Clinical notes are read-only.`
                    : "Type clinical notes, diagnostic updates, or treatment instructions..."
                }
                className={`w-full border rounded-2xl p-3 text-xs focus:outline-none font-medium ${
                  !canEdit
                    ? "bg-slate-100 dark:bg-[#061A14] border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed"
                    : "bg-slate-50 dark:bg-[#061A14] border-slate-200 dark:border-emerald-500/20 text-slate-900 dark:text-white placeholder-slate-400 focus:border-emerald-500"
                }`}
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={updating || !canEdit}
                  onClick={handleSaveNotes}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-black shadow-md transition ${
                    !canEdit
                      ? "bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 cursor-not-allowed opacity-60"
                      : "bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer shadow-emerald-950/30"
                  }`}
                >
                  {isResolved
                    ? "Case Resolved (Notes Locked)"
                    : isAssignedToOther
                    ? "Notes Locked (Read-Only)"
                    : updating
                    ? "Saving..."
                    : "Save Clinical Notes"}
                </button>

                <button
                  type="button"
                  disabled={!canEdit || isAssignedToOther}
                  onClick={handleSendSMS}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition ${
                    isAssignedToOther
                      ? "bg-slate-100 dark:bg-[#061A14] text-slate-400 border-slate-200 dark:border-slate-800 cursor-not-allowed"
                      : "bg-slate-50 dark:bg-[#061A14] hover:bg-slate-100 dark:hover:bg-[#0B251D] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-emerald-500/20 cursor-pointer"
                  }`}
                  title={
                    isAssignedToOther
                      ? "SMS Locked: Case is assigned to another veterinarian"
                      : "Send Advisory SMS to Farmer (Simulated)"
                  }
                >
                  {isAssignedToOther ? "🔒 SMS Locked" : smsSent ? "✓ Sent!" : "📱 SMS"}
                </button>
              </div>
            </div>

          </div>

        </div>

      </main>

      {activeModal === 'sample' && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#071F18] border border-slate-200 dark:border-emerald-500/30 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-scale-up text-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-emerald-500/15 pb-3">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>🧪</span> Record Sample Collection
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white font-bold text-sm">✕</button>
            </div>

            <form onSubmit={handleRecordSampleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Sample Type</label>
                <select
                  value={sampleForm.sample_type}
                  onChange={(e) => setSampleForm({ ...sampleForm, sample_type: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/20 rounded-xl p-2.5 text-slate-900 dark:text-white font-medium focus:border-emerald-500"
                >
                  <option value="oral_lesion_swab">Oral / Vesicular Lesion Swab</option>
                  <option value="whole_blood_edta">Whole Blood (EDTA)</option>
                  <option value="serum">Serum (Clotted Blood)</option>
                  <option value="nasal_swab">Nasal / Oropharyngeal Swab</option>
                  <option value="lesion_scab_tissue">Skin Scab / Lesion Tissue</option>
                  <option value="milk_sample">Milk Sample</option>
                  <option value="fecal_sample">Fecal Sample</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Sample Tracking ID</label>
                <input
                  type="text"
                  required
                  value={sampleForm.sample_id}
                  onChange={(e) => setSampleForm({ ...sampleForm, sample_id: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/20 rounded-xl p-2.5 text-emerald-600 dark:text-emerald-400 font-mono font-bold focus:border-emerald-500"
                  placeholder="e.g. SMP-2026-0021"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Collection Notes</label>
                <textarea
                  rows={3}
                  value={sampleForm.notes}
                  onChange={(e) => setSampleForm({ ...sampleForm, notes: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/20 rounded-xl p-2.5 text-slate-900 dark:text-white font-medium focus:border-emerald-500"
                  placeholder="Aseptic collection notes, cold chain status, etc."
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 py-2.5 bg-slate-100 dark:bg-[#061A14] hover:bg-slate-200 dark:hover:bg-[#0B251D] text-slate-700 dark:text-slate-300 font-bold rounded-xl border border-slate-200 dark:border-emerald-500/20"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-xl shadow-lg cursor-pointer"
                >
                  {updating ? "Saving..." : "Save Sample"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'referral' && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#071F18] border border-slate-200 dark:border-emerald-500/30 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-scale-up text-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-emerald-500/15 pb-3">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>📤</span> Diagnostic Laboratory Referral
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white font-bold text-sm">✕</button>
            </div>

            <form onSubmit={handleRecordReferralSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Destination Laboratory</label>
                <input
                  type="text"
                  required
                  value={referralForm.lab_name}
                  onChange={(e) => setReferralForm({ ...referralForm, lab_name: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/20 rounded-xl p-2.5 text-slate-900 dark:text-white font-bold focus:border-emerald-500"
                  placeholder="e.g. District Veterinary Diagnostic Laboratory"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Referral / Dispatch Number</label>
                <input
                  type="text"
                  required
                  value={referralForm.referral_number}
                  onChange={(e) => setReferralForm({ ...referralForm, referral_number: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/20 rounded-xl p-2.5 text-amber-600 dark:text-amber-400 font-mono font-bold focus:border-emerald-500"
                  placeholder="e.g. REF-2026-0048"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Referral Instructions / Transit Mode</label>
                <textarea
                  rows={3}
                  value={referralForm.notes}
                  onChange={(e) => setReferralForm({ ...referralForm, notes: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/20 rounded-xl p-2.5 text-slate-900 dark:text-white font-medium focus:border-emerald-500"
                  placeholder="Cold chain transport via courier on ice packs for urgent RT-PCR assay."
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 py-2.5 bg-slate-100 dark:bg-[#061A14] hover:bg-slate-200 dark:hover:bg-[#0B251D] text-slate-700 dark:text-slate-300 font-bold rounded-xl border border-slate-200 dark:border-emerald-500/20"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl shadow-lg cursor-pointer"
                >
                  {updating ? "Saving..." : "Dispatch Referral"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeModal === 'result' && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#071F18] border border-slate-200 dark:border-emerald-500/30 rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 animate-scale-up text-slate-900 dark:text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-emerald-500/15 pb-3">
              <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <span>🔬</span> Record Official Diagnostic Report
              </h3>
              <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white font-bold text-sm">✕</button>
            </div>

            <form onSubmit={handleRecordResultSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-2">Diagnostic Test Outcome</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'positive', label: 'Positive', color: 'border-rose-500 text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60' },
                    { id: 'negative', label: 'Negative', color: 'border-emerald-500 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60' },
                    { id: 'inconclusive', label: 'Inconclusive', color: 'border-amber-500 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60' }
                  ].map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setResultForm({ ...resultForm, lab_result: opt.id })}
                      className={`py-2.5 px-2 rounded-xl border text-center font-bold text-xs cursor-pointer transition ${
                        resultForm.lab_result === opt.id
                          ? `${opt.color} ring-2 ring-emerald-500/30 shadow-sm`
                          : 'bg-slate-50 dark:bg-[#061A14] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#0B251D]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {resultForm.lab_result === 'positive' && (
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Confirmed Pathogen / Disease</label>
                  <input
                    type="text"
                    required
                    value={resultForm.confirmed_disease}
                    onChange={(e) => setResultForm({ ...resultForm, confirmed_disease: e.target.value })}
                    className="w-full bg-slate-50 dark:bg-[#061A14] border border-rose-300 dark:border-rose-800/80 rounded-xl p-2.5 text-rose-700 dark:text-rose-300 font-bold focus:border-rose-500"
                    placeholder="e.g. foot_and_mouth, anthrax, lumpy_skin"
                  />
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 block">
                    Suspected was: {prediction?.disease}
                  </span>
                </div>
              )}

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Diagnostic Assay / Methodology</label>
                <input
                  type="text"
                  value={resultForm.test_method}
                  onChange={(e) => setResultForm({ ...resultForm, test_method: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/20 rounded-xl p-2.5 text-slate-900 dark:text-white font-medium focus:border-emerald-500"
                  placeholder="e.g. Real-Time RT-PCR, ELISA, Microscopy"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1">Laboratory Comments & Clinical Interpretation</label>
                <textarea
                  rows={3}
                  value={resultForm.result_notes}
                  onChange={(e) => setResultForm({ ...resultForm, result_notes: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-[#061A14] border border-slate-200 dark:border-emerald-500/20 rounded-xl p-2.5 text-slate-900 dark:text-white font-medium focus:border-emerald-500"
                  placeholder="Diagnostic titer values, serotype notes, containment recommendations."
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="flex-1 py-2.5 bg-slate-100 dark:bg-[#061A14] hover:bg-slate-200 dark:hover:bg-[#0B251D] text-slate-700 dark:text-slate-300 font-bold rounded-xl border border-slate-200 dark:border-emerald-500/20"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="flex-1 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white font-bold rounded-xl shadow-lg cursor-pointer"
                >
                  {updating ? "Saving..." : "Save Lab Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}

