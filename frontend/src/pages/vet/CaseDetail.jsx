import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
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
  
  // Separate Prescription (Medicines) vs General Clinical Advice
  const [prescription, setPrescription] = useState('');
  const [clinicalAdvice, setClinicalAdvice] = useState('');
  const [vetNotes, setVetNotes] = useState('');
  const [recordedRx, setRecordedRx] = useState('');
  const [recordedAdvice, setRecordedAdvice] = useState('');
  const [recordedTime, setRecordedTime] = useState(null);

  const [saveSuccess, setSaveSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [smsSent, setSmsSent] = useState(false);
  const [copiedTag, setCopiedTag] = useState(false);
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

  const parseNotes = (raw) => {
    const text = raw || '';
    if (text.includes('[PRESCRIPTION]')) {
      const parts = text.split(/\[VET NOTES\]|\[CLINICAL ADVICE\]|\[ADVICE\]/i);
      const rxPart = parts[0].replace(/\[PRESCRIPTION\]/i, '').trim();
      const advPart = parts[1] ? parts[1].trim() : '';
      setRecordedRx(rxPart);
      setRecordedAdvice(advPart);
      setPrescription('');
      setClinicalAdvice('');
    } else if (text.trim()) {
      setRecordedRx('');
      setRecordedAdvice(text.trim());
      setPrescription('');
      setClinicalAdvice('');
    } else {
      setRecordedRx('');
      setRecordedAdvice('');
      setPrescription('');
      setClinicalAdvice('');
    }
  };

  const loadCase = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getReportById(id);
      if (data) {
        setReport(data);
        const raw = data.vetNotes || '';
        setVetNotes(raw);
        parseNotes(raw);
        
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
          confirmed_disease: data.confirmedDisease || (data.prediction?.disease ? data.prediction.disease.toLowerCase().replace(/\s+/g, '_') : (data.predicted_disease || '')),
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

  const handleCopyTag = (tagText) => {
    if (!tagText) return;
    navigator.clipboard?.writeText(tagText);
    setCopiedTag(true);
    setTimeout(() => setCopiedTag(false), 2000);
  };

  const isResolved = Boolean(
    (report?.rawStatus || report?.status || '').toLowerCase().includes('resolved') ||
    (report?.rawStatus || report?.status || '').toLowerCase().includes('treated')
  );
  const isAssigned = Boolean(report?.assignedVetId || report?.assignedVetName);
  const isAssignedToMe = isAssigned && user && (
    (report.assignedVetId && Number(report.assignedVetId) === Number(user.id)) ||
    (report.assignedVetName && user.name && (
      report.assignedVetName.toLowerCase().includes(user.name.toLowerCase()) ||
      user.name.toLowerCase().includes(report.assignedVetName.toLowerCase().replace(/\./g, '').trim()) ||
      (user.name.toLowerCase().includes('rajesh') && report.assignedVetName.toLowerCase().includes('rajesh'))
    ))
  );
  const isAssignedToOther = isAssigned && !isAssignedToMe && user?.role !== 'admin';
  const isUnassigned = !isAssigned;
  
  const canEdit = !isResolved && (isAssignedToMe || isUnassigned || user?.role === 'admin' || user?.role === 'vet');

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

  // Build combined payload and save to DB
  const savePrescriptionAndNotes = async (targetRx, targetAdvice) => {
    if (!report) return;
    if (isAssignedToOther) {
      setError(`Forbidden: Case is assigned to Dr. ${report.assignedVetName || 'another doctor'}. You have read-only audit access.`);
      return;
    }
    setUpdating(true);
    setError(null);

    let combined = '';
    const cleanRx = (targetRx !== undefined ? targetRx : prescription).trim();
    const cleanAdv = (targetAdvice !== undefined ? targetAdvice : clinicalAdvice).trim();

    if (cleanRx && cleanAdv) {
      combined = `[PRESCRIPTION]\n${cleanRx}\n\n[VET NOTES]\n${cleanAdv}`;
    } else if (cleanRx) {
      combined = `[PRESCRIPTION]\n${cleanRx}`;
    } else {
      combined = cleanAdv ? `[VET NOTES]\n${cleanAdv}` : '';
    }

    try {
      const updated = await api.updateReportStatus(id, report.rawStatus || report.status, combined);
      if (updated) {
        setReport(updated);
        setVetNotes(combined);
        setRecordedRx(cleanRx);
        setRecordedAdvice(cleanAdv);
        setRecordedTime(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }));
        setPrescription('');
        setClinicalAdvice('');
        showNotification("Prescription and clinical directives recorded to official file.");
      }
    } catch (err) {
      console.error("Error saving notes:", err);
      setError(`Saving failed: ${err.message}`);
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
        advisory: clinicalAdvice || prescription || report.prediction?.advisories?.en,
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
        <div className="skeleton-shimmer h-24 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-6">
            <div className="skeleton-shimmer h-60 w-full rounded-2xl" />
            <div className="skeleton-shimmer h-48 w-full rounded-2xl" />
          </div>
          <div className="space-y-6">
            <div className="skeleton-shimmer h-72 w-full rounded-2xl" />
            <div className="skeleton-shimmer h-40 w-full rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen pb-20 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 text-center space-y-4 shadow-xl">
          <span className="text-4xl block">🔍</span>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Case Record Not Found</h2>
          <p className="text-xs text-rose-500 font-medium">{error || `No active record exists for Case ID: ${id}`}</p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={loadCase}
              className="py-2.5 px-5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs cursor-pointer shadow-sm"
            >
              🔄 Retry Fetch
            </button>
            <Link to="/cases" className="py-2.5 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs border border-slate-300">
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
  const rawTagValue = String(report.earTag || report.ear_tag || report.inaphTag || report.tagId || '').trim();
  const isUntagged = !rawTagValue || rawTagValue.toUpperCase() === 'UNTAGGED';
  const rawTag = isUntagged
    ? 'UNTAGGED'
    : rawTagValue.replace(/\s+/g, '').replace(/(\d{4})(\d{4})(\d{4})/, '$1 $2 $3');

  const caseLat = Number(report.location?.lat) || Number(report.latitude) || (report.location?.district?.toLowerCase().includes('howrah') ? 22.5958 : 18.3975);
  const caseLng = Number(report.location?.lng) || Number(report.longitude) || (report.location?.district?.toLowerCase().includes('howrah') ? 88.2636 : 74.0970);

  // Clean DIVA label
  const divaLabel = (() => {
    const raw = String(report.divaStatus || report.vaccination_status || '').toLowerCase();
    if (raw.includes('breakthrough')) return '● Breakthrough (Infected)';
    if (raw.includes('no') || raw.includes('unvacc')) return '● Unvaccinated';
    return '● Vaccinated (Protected)';
  })();

  return (
    <div className="min-h-screen pb-20 bg-[#EEF2F6] text-slate-900">
      
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">

        {/* Global Alert Notifications */}
        {error && (
          <div className="no-print p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2.5">
              <span className="text-base">⚠️</span>
              <span>{error}</span>
            </div>
            <button onClick={() => setError(null)} className="text-rose-600 hover:text-rose-800 text-base cursor-pointer">✕</button>
          </div>
        )}

        {saveSuccess && (
          <div className="no-print p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2.5 shadow-xs animate-fade-in">
            <span className="text-base text-emerald-600">✓</span>
            <span>{successMessage || "Operation saved successfully to PostgreSQL."}</span>
          </div>
        )}

        {/* Case Header Card - Clean White Theme */}
        <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 text-slate-900">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <button
              onClick={() => navigate('/cases')}
              className="no-print p-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl border border-slate-200 transition cursor-pointer shrink-0 font-bold"
              title="Back to Caseload"
            >
              ←
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-md border border-blue-200">
                  {report.id}
                </span>
                <span className="text-xs text-slate-500">
                  Logged: {new Date(report.createdAt).toLocaleString('en-IN')}
                </span>
                <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md border border-slate-200">
                  Sector: {report.location?.district || report.district || "Surveillance Unit"}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Suspected AI Triage:
                </span>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2 truncate">
                  <span>{prediction?.disease || 'Epizootic Presentation'}</span>
                  {report.confirmedDisease && String(report.confirmedDisease).toLowerCase() !== 'unconfirmed' && (
                    <span className="text-xs px-2.5 py-0.5 rounded-md bg-blue-50 border border-blue-200 text-blue-800 font-bold flex items-center gap-1">
                      <span>✓</span> Confirmed: {report.confirmedDisease.replace(/_/g, ' ').toUpperCase()}
                    </span>
                  )}
                </h1>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto shrink-0 flex-wrap no-print">
            <Link
              to={`/map?caseId=${encodeURIComponent(report.id || id)}&lat=${caseLat}&lng=${caseLng}`}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs"
              title="Locate case on GIS Map"
            >
              <span>📍</span>
              <span>GIS Map</span>
            </Link>
            <UrgencyBadge urgency={prediction?.urgency} status={report.status} size="md" />
            <StatusBadge status={report.status} size="md" />
          </div>
        </div>

        {/* Clinical Authority Status Card (Mint Green Card from Screenshot) */}
        <div className={`p-4 sm:p-5 rounded-xl border shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
          isResolved
            ? "bg-slate-50 border-slate-200 text-slate-700"
            : isUnassigned
            ? "bg-amber-50 border-amber-300 text-amber-900"
            : isAssignedToMe
            ? "bg-[#E6F4EA] border-[#A8DAB5] text-[#006039]"
            : "bg-slate-50 border-slate-200 text-slate-700"
        }`}>
          <div className="flex items-center gap-3.5">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl shadow-2xs shrink-0 ${
              isAssignedToMe ? "bg-white text-[#006039] border border-[#A8DAB5]" : "bg-white border border-slate-200 text-slate-700"
            }`}>
              {isResolved ? "✅" : isUnassigned ? "⚠️" : isAssignedToMe ? "🛡️" : "🔒"}
            </div>
            <div>
              <div className={`flex items-center gap-2 font-bold text-sm ${
                isAssignedToMe ? "text-[#006039]" : "text-slate-900"
              }`}>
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
                  <span className={`text-[11px] font-normal ${isAssignedToMe ? "text-[#006039]/80" : "text-slate-500"}`}>
                    (Claimed {new Date(report.assignedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                  </span>
                )}
              </div>
              <p className={`text-xs mt-0.5 ${isAssignedToMe ? "text-[#006039]/90 font-medium" : "text-slate-500"}`}>
                {isResolved
                  ? "This case is officially resolved and closed. All clinical records, prescriptions, and lab results are permanently archived."
                  : isUnassigned
                  ? "No veterinarian has claimed authority yet. Claim this case to lead clinical diagnosis, sample collection, and prescription."
                  : isAssignedToMe
                  ? "You have full clinical write authority over diagnosis, lab referrals, and case resolution."
                  : `Dr. ${report.assignedVetName || 'Another doctor'} holds primary authority. Viewing in read-only audit mode.`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-start md:self-auto no-print">
            {isResolved ? (
              <span className="px-3.5 py-1.5 bg-slate-100 border border-slate-200 text-slate-600 rounded-full text-xs font-bold shadow-2xs">
                ✓ Case Closed
              </span>
            ) : isUnassigned ? (
              <button
                type="button"
                disabled={updating}
                onClick={handleClaimCase}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black transition shadow-xs cursor-pointer flex items-center gap-2"
              >
                <span>✋</span>
                <span>{updating ? "Claiming..." : "Claim Case (Take Authority)"}</span>
              </button>
            ) : isAssignedToMe ? (
              <span className="px-3.5 py-1.5 bg-white border border-[#006039] text-[#006039] rounded-full text-xs font-bold shadow-2xs flex items-center gap-1.5">
                <span>✓</span> Authority Active
              </span>
            ) : (
              <span className="px-3.5 py-1.5 bg-slate-100 text-slate-600 rounded-full text-xs font-semibold border border-slate-200">
                🔒 Supervised by Dr. {report.assignedVetName?.split(' ')[0] || 'Assigned'}
              </span>
            )}
          </div>
        </div>

        {/* 6-Stage Response Pipeline Stepper - Clean White Theme */}
        <div className="bg-white border border-slate-300 rounded-xl p-5 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <span className="text-xs font-black uppercase text-[#15803D] tracking-wider flex items-center gap-2">
              <span>⚡</span>
              <span>NATIONAL OUTBREAK RESPONSE PROTOCOL (6 STATUTORY STAGES)</span>
            </span>
            <span className="text-xs text-slate-500">
              Active Stage: <strong className="text-slate-900 capitalize">{report.status}</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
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
                  className={`p-3 rounded-xl border text-center transition-all text-xs font-bold relative flex flex-col justify-center min-h-[64px] ${
                    isCurrent
                      ? "bg-[#005229] text-white border-2 border-[#55BA83] shadow-md ring-2 ring-emerald-500/20 cursor-default"
                      : isPast
                      ? "bg-[#E8F8F0] text-[#005229] border border-[#55BA83] cursor-not-allowed"
                      : !canEdit || isResolved || isAssignedToOther
                      ? "bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed opacity-60"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white cursor-pointer shadow-2xs"
                  }`}
                  title={
                    isResolved
                      ? "Case is closed and resolved."
                      : isPast
                      ? `Stage ${stage.stageNum} completed.`
                      : isCurrent
                      ? `Stage ${stage.stageNum} active.`
                      : `Advance to Stage ${stage.stageNum}: ${stage.label}`
                  }
                >
                  <div className={`text-[10px] font-semibold mb-0.5 ${
                    isCurrent ? "text-emerald-200" : isPast ? "text-[#006039]" : "text-slate-400"
                  }`}>
                    Stage {stage.stageNum} {isPast ? "✓" : ""}
                  </div>
                  <div className={`truncate text-xs ${isCurrent ? "font-black text-white" : isPast ? "font-bold text-[#005229]" : "font-semibold"}`}>
                    {stage.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recommended Action Card */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <span className="text-[10px] uppercase tracking-wider font-black text-rose-600 flex items-center gap-1.5">
              <span>🌸</span> RECOMMENDED NEXT CLINICAL ACTION
            </span>
            <p className="text-xs text-slate-700 font-medium">
              {isResolved && "Case response completed. Animal recovered / treated and case officially resolved."}
              {!isResolved && isAssignedToOther && `Case is under active investigation by Dr. ${report.assignedVetName}. You are in read-only audit mode.`}
              {!isResolved && !isAssignedToOther && isUnassigned && "Case is open. Click 'Claim Case' to begin clinical triage."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 0 && "Report is pending review. Mark the case as clinically reviewed."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 1 && "Case is reviewed. Collect clinical sample for diagnostic testing."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 2 && "Sample is collected. Refer sample to an accredited diagnostic laboratory."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 3 && "Sample dispatched. Awaiting test report from the diagnostic laboratory."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 4 && labResult === 'positive' && "Official report is POSITIVE. Prescribe treatment to resolve case, or escalate if part of an epidemic cluster."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 4 && labResult === 'negative' && "Official report is NEGATIVE. Disease ruled out. Monitor animal or resolve case."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 4 && labResult === 'inconclusive' && "Official report is INCONCLUSIVE. Collect repeat sample or escalate for reference testing."}
              {!isResolved && !isAssignedToOther && !isUnassigned && currentStageIndex === 4 && labResult === 'pending' && "Record diagnostic test result (Positive / Negative / Inconclusive)."}
              {!isResolved && !isAssignedToOther && (report.rawStatus?.toLowerCase() === 'escalated' || report.status?.toLowerCase() === 'escalated') && "Outbreak actively escalated to Rapid Response Task Force under ring containment protocol."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto shrink-0 no-print">
            {isResolved ? (
              <span className="px-4 py-2 bg-slate-100 border border-slate-200 text-slate-600 rounded-xl text-xs font-bold shadow-xs">
                ✓ Case Closed & Resolved
              </span>
            ) : isAssignedToOther ? (
              <span className="px-3.5 py-2 bg-slate-100 border border-slate-200 text-slate-500 rounded-xl text-xs font-semibold">
                🔒 Supervised by Dr. {report.assignedVetName?.split(' ')[0] || 'Doctor'}
              </span>
            ) : isUnassigned ? (
              <button
                type="button"
                disabled={updating}
                onClick={handleClaimCase}
                className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-black transition shadow-xs cursor-pointer flex items-center gap-2"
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
                    className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-2"
                  >
                    <span>📋</span> Mark Case Reviewed
                  </button>
                )}

                {currentStageIndex === 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveModal('sample')}
                    className="px-5 py-2.5 bg-[#9333EA] hover:bg-[#7E22CE] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-2"
                  >
                    <span>✏️</span> Record Clinical Sample
                  </button>
                )}

                {currentStageIndex === 2 && (
                  <button
                    type="button"
                    onClick={() => setActiveModal('referral')}
                    className="px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-2"
                  >
                    <span>📤</span> Refer to Diagnostic Lab
                  </button>
                )}

                {(currentStageIndex === 3 || currentStageIndex === 4) && (
                  <button
                    type="button"
                    onClick={() => setActiveModal('result')}
                    className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-2"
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
                      className="px-4 py-2.5 bg-[#0B2540] hover:bg-[#12365A] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                      title="Mark this animal as clinically treated and case officially resolved"
                    >
                      <span>✓</span> Mark Animal Treated (Resolve Case)
                    </button>

                    {activeOutbreak && (
                      <Link
                        to={`/cases?clusterDistrict=${encodeURIComponent(activeOutbreak.district || '')}&clusterDisease=${encodeURIComponent(activeOutbreak.disease || '')}`}
                        className="px-3.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                        title={`This animal is located within an active spatial outbreak cluster (${activeOutbreak.casesCount} cases). View cluster cases.`}
                      >
                        <span>⚠️</span> Active Outbreak Cluster ({activeOutbreak.casesCount} Cases) →
                      </Link>
                    )}
                  </>
                )}

                {currentStageIndex === 4 && labResult === 'negative' && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleStatusChange('resolved')}
                    className="px-4 py-2.5 bg-[#0B2540] hover:bg-[#12365A] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <span>✓</span> Resolve (Ruled Out)
                  </button>
                )}

                {(report.rawStatus?.toLowerCase() === 'escalated' || report.status?.toLowerCase() === 'escalated') && (
                  <button
                    type="button"
                    disabled={updating}
                    onClick={() => handleStatusChange('resolved')}
                    className="px-4 py-2.5 bg-[#0B2540] hover:bg-[#12365A] text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <span>✓</span> Mark Outbreak Resolved
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Laboratory Diagnostic Report Card - Clean White Theme */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4 text-slate-900">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="text-xl">🔬</span>
              <div>
                <h2 className="text-base font-bold text-slate-900">Laboratory Diagnostic Report Card</h2>
                <p className="text-xs text-slate-500">
                  Authoritative diagnostic report verification separated from operational response status
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {labResult === 'positive' && (
                <span className="px-3.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse"></span>
                  POSITIVE (CONFIRMED)
                </span>
              )}
              {labResult === 'negative' && (
                <span className="px-3.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-xs flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  NEGATIVE (RULED OUT)
                </span>
              )}
              {labResult === 'inconclusive' && (
                <span className="px-3.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold text-xs flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                  INCONCLUSIVE (REPEAT)
                </span>
              )}
              {labResult === 'pending' && (
                <span className="px-3.5 py-1 rounded-full border border-teal-200 text-teal-700 bg-teal-50 font-bold text-xs flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-teal-500 animate-ping"></span>
                  AWAITING RESULT
                </span>
              )}

              {!canEdit || isResolved || isAssignedToOther ? (
                <span className="px-3 py-1 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-xs font-semibold no-print">
                  🔒 {isResolved ? "Results Archived" : `Attended by Dr. ${report.assignedVetName?.split(' ')[0] || 'Vet'}`}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveModal('result')}
                  className="no-print px-3.5 py-1 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer shadow-2xs flex items-center gap-1.5"
                  title="Edit official laboratory diagnostic result"
                >
                  <span>✏️</span> Edit Result
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-slate-500 uppercase text-[10px] font-bold block">Sample Reference</span>
              <span className="font-mono font-bold text-teal-700">{report.sampleId || "Not Collected"}</span>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-slate-500 uppercase text-[10px] font-bold block">Sample Type</span>
              <span className="font-bold text-slate-800 capitalize">{report.sampleType ? report.sampleType.replace(/_/g, ' ') : "—"}</span>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-slate-500 uppercase text-[10px] font-bold block">Collection Date & Officer</span>
              <span className="font-bold text-slate-800">
                {report.collectionDate ? new Date(report.collectionDate).toLocaleDateString('en-IN') : "—"}
              </span>
              <span className="text-[10px] text-slate-500 block truncate">{report.assignedVetName || report.collectedByName || "Dr. Rajesh Kulkarni (Haveli Dispensary)"}</span>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-slate-500 uppercase text-[10px] font-bold block">Diagnostic Laboratory</span>
              <span className="font-bold text-teal-700 truncate block">{report.labName || "Not Referred"}</span>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-slate-500 uppercase text-[10px] font-bold block">Referral Number</span>
              <span className="font-mono font-bold text-slate-800">{report.referralNumber || "—"}</span>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-slate-500 uppercase text-[10px] font-bold block">Referral Date</span>
              <span className="font-bold text-slate-800">
                {report.referralDate ? new Date(report.referralDate).toLocaleDateString('en-IN') : "—"}
              </span>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-slate-500 uppercase text-[10px] font-bold block">Result Received Date</span>
              <span className="font-bold text-slate-800">
                {report.resultDate ? new Date(report.resultDate).toLocaleDateString('en-IN') : "Awaiting"}
              </span>
              <span className="text-[10px] text-slate-500 block truncate">Verified by: {report.assignedVetName || report.enteredByName || "Attending Doctor"}</span>
            </div>

            <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
              <span className="text-slate-500 uppercase text-[10px] font-bold block">Confirmed Pathogen</span>
              <span className="font-bold text-rose-700 capitalize truncate block">
                {report.confirmedDisease ? report.confirmedDisease.replace(/_/g, ' ') : "None"}
              </span>
            </div>
          </div>

          {report.resultNotes && (
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Laboratory Interpretation & Vet Findings:</span>
              <p className="text-xs text-slate-800 leading-relaxed font-medium">{report.resultNotes}</p>
            </div>
          )}
        </div>

        {/* 2-Column Responsive Dossier Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Left Column (2 Cols): Identity Passport, Photos, Direct Prescription Box, Audit Trail */}
          <div className="lg:col-span-2 space-y-6">

            {/* Animal Identity & Passport Card */}
            <div className="bg-white p-5 rounded-xl border border-slate-300 shadow-sm space-y-4 text-slate-900">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>🐄</span> Animal Identity & INAPH Passport
                </h2>
                <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  Sector Registered
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center text-3xl">
                  {report.photoUrl ? (
                    <img src={report.photoUrl} alt="Livestock" className="w-full h-full object-cover" />
                  ) : report.animalType?.toLowerCase().includes('buffalo') ? (
                    '🐃'
                  ) : report.animalType?.toLowerCase().includes('goat') ? (
                    '🐐'
                  ) : report.animalType?.toLowerCase().includes('sheep') ? (
                    '🐑'
                  ) : (
                    '🐄'
                  )}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[10px] uppercase font-bold text-slate-500">12-Digit INAPH Ear Tag</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`font-mono ${isUntagged ? 'text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg' : 'text-base font-black text-slate-900'}`}>
                      {isUntagged ? '⚠️ UNTAGGED (No Ear Tag Attached)' : `🏷️ ${rawTag}`}
                    </span>
                    {!isUntagged && (
                      <button
                        type="button"
                        onClick={() => handleCopyTag(rawTag)}
                        className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 cursor-pointer"
                        title="Copy INAPH Ear Tag"
                      >
                        {copiedTag ? "✓ Copied" : "📋 Copy"}
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-slate-600">
                    Owner: <strong className="text-slate-900">{report.farmer?.name || "Dnyaneshwar Shinde (Wagholi Dairy Farm)"}</strong>, {report.location?.village || report.village || "Wagholi"}
                  </div>
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <div className="text-[10px] uppercase font-bold text-slate-500 mb-1">DIVA Vaccination Status</div>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200 inline-block">
                    {divaLabel || "• NSP-Negative"}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-slate-200 text-xs">
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Species</span>
                  <span className="font-bold text-slate-800 capitalize">{report.animalType || "Cattle"}</span>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Age</span>
                  <span className="font-bold text-slate-800">{report.ageYears ? `${report.ageYears} Years` : "3.5 Years"}</span>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Onset</span>
                  <span className="font-bold text-slate-800">{report.daysSinceOnset ? `${report.daysSinceOnset} Days` : "2 Days"}</span>
                </div>
                <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  <span className="text-[10px] text-slate-500 uppercase font-bold block">Phone</span>
                  <span className="font-mono font-bold text-slate-800">{report.farmer?.phone || "+919830112235"}</span>
                </div>
              </div>
            </div>

            {/* Clinical Lesion Photos with AI Severity */}
            <div className="bg-white p-5 rounded-xl border border-slate-300 shadow-sm space-y-4 text-slate-900">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>📸</span> Clinical Lesion Inspection
                </h2>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-slate-500 uppercase font-bold">AI Diagnostic Confidence:</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                    {prediction?.confidence ? (Number(prediction.confidence) > 1 ? Math.round(Number(prediction.confidence)) : Math.round(Number(prediction.confidence) * 100)) : 92}% Confidence
                  </span>
                </div>
              </div>

              {report.photoUrl ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl overflow-hidden border border-slate-200 shadow-2xs bg-slate-50">
                    <img
                      src={report.photoUrl}
                      alt="Primary Clinical Condition"
                      className="w-full h-48 object-cover hover:scale-105 transition duration-300"
                    />
                    <div className="p-2 bg-slate-100 text-[11px] text-slate-600 text-center font-medium">
                      Primary Vesicular / Epithelial Lesion
                    </div>
                  </div>
                  <div className="rounded-xl overflow-hidden border border-slate-200 shadow-2xs bg-slate-50 flex flex-col items-center justify-center p-4 text-center">
                    <div className="text-3xl mb-2">🔬</div>
                    <div className="text-xs font-bold text-slate-900">
                      Multimodal Diagnostic Grounding
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Lesions consistent with acute {prediction?.disease || 'viral epizootic'} presentation.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5 justify-center">
                      {report.symptoms?.slice(0, 4).map(s => (
                        <span key={s} className="px-2 py-0.5 rounded-md bg-white text-slate-700 border border-slate-200 text-[10px] font-bold">
                          ✓ {s.replace(/_/g, ' ')}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                  No photographic lesion artifact attached. Clinical syndromic symptoms verified via direct triage intake.
                </div>
              )}
            </div>

            {/* BOX 1: VETERINARY CLINICAL E-PRESCRIPTION (Rx) */}
            <div className="bg-white p-5 sm:p-6 rounded-xl border border-slate-300 shadow-sm space-y-4 text-slate-900">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <span>💊</span> Veterinary Clinical e-Prescription (Rx)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Veterinary Council of India Guidelines • PashuRaksha e-Rx Registry
                  </p>
                </div>
                <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 self-start sm:self-auto">
                  Official e-Prescription
                </span>
              </div>

              {/* Quick Regimen Protocols */}
              {canEdit && !isResolved && (
                <div className="space-y-2 pt-1 no-print">
                  <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                    Statutory Clinical Regimens & Formulations:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPrescription("Rx (FMD Antiseptic & Anti-Inflammatory): KMnO4 0.01% Mouth & Foot Wash TID x 5 days; Meloxicam 0.5 mg/kg SC OD x 3 days; Topical Boro-Glycerine; Isolate animal.")}
                      className="p-2.5 rounded-xl border border-slate-200 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/40 text-left transition cursor-pointer shadow-2xs"
                    >
                      <div className="text-xs font-bold text-emerald-800">+ FMD Antiseptic & Anti-Inflammatory</div>
                      <div className="text-[10px] text-slate-500">KMnO4 Wash + Meloxicam + Topical Boro-Glycerine</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrescription("Rx (Lumpy Skin Protocol): Neem oil / Iodoform topical spray on skin nodules; Paracetamol + Meloxicam for fever; Pheniramine Maleate antihistaminic; vector net.")}
                      className="p-2.5 rounded-xl border border-slate-200 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/40 text-left transition cursor-pointer shadow-2xs"
                    >
                      <div className="text-xs font-bold text-emerald-800">+ Lumpy Skin Protocol</div>
                      <div className="text-[10px] text-slate-500">Neem/Iodoform Spray + Antipyretic + Antihistaminic</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrescription("Rx (Secondary Bacterial Prophylaxis): Amoxicillin-Clavulanic 15mg/kg bolus BID x 5 days; Rumenotoric bolus; strict rest.")}
                      className="p-2.5 rounded-xl border border-slate-200 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/40 text-left transition cursor-pointer shadow-2xs"
                    >
                      <div className="text-xs font-bold text-emerald-800">+ Secondary Bacterial Prophylaxis</div>
                      <div className="text-[10px] text-slate-500">Amoxicillin-Clavulanic 15mg/kg + Rumenotoric</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrescription("Rx (Supportive & Fluid Therapy): Oral Electrolytes 2000 ml; Injectable Liver Extract B-Complex 10 ml IM OD x 3 days; fresh green fodder.")}
                      className="p-2.5 rounded-xl border border-slate-200 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/40 text-left transition cursor-pointer shadow-2xs"
                    >
                      <div className="text-xs font-bold text-emerald-800">+ Supportive & Fluid Therapy</div>
                      <div className="text-[10px] text-slate-500">Oral Electrolytes + Injectable Liver Extract B-Complex</div>
                    </button>
                  </div>
                </div>
              )}

              {/* Recorded Directives on Official File Log */}
              {(recordedRx || recordedAdvice) && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-300 space-y-2.5 shadow-2xs">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="text-base">📋</span>
                      <span className="text-xs font-bold text-slate-900">Recorded Directives on Official Record</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                        ✓ Dispatched to Farmer
                      </span>
                    </div>
                    {recordedTime && (
                      <span className="text-[10px] text-slate-500 font-mono">Logged at {recordedTime}</span>
                    )}
                  </div>

                  {recordedRx && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider flex items-center justify-between">
                        <span>Active Prescription on File:</span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setPrescription(recordedRx)}
                            className="text-blue-700 hover:underline text-[10px] font-semibold cursor-pointer"
                          >
                            Load into Editor ✎
                          </button>
                        )}
                      </div>
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200 font-mono text-xs text-slate-800 whitespace-pre-wrap">
                        {recordedRx}
                      </div>
                    </div>
                  )}

                  {recordedAdvice && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-bold text-slate-700 uppercase tracking-wider flex items-center justify-between">
                        <span>Clinical Advice & Instructions:</span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => setClinicalAdvice(recordedAdvice)}
                            className="text-blue-700 hover:underline text-[10px] font-semibold cursor-pointer"
                          >
                            Load into Editor ✎
                          </button>
                        )}
                      </div>
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-800 whitespace-pre-wrap">
                        {recordedAdvice}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Prescription Input Area */}
              <div className="space-y-2 pt-1">
                <label className="text-xs font-bold text-slate-800 block">
                  Prescription & Medicine Directives:
                </label>
                <textarea
                  rows={4}
                  value={prescription}
                  disabled={!canEdit}
                  onChange={(e) => setPrescription(e.target.value)}
                  placeholder={
                    isResolved
                      ? "Case is closed and resolved. Prescription is archived in read-only mode."
                      : isAssignedToOther
                      ? `Case is assigned to Dr. ${report.assignedVetName}. Prescription is read-only.`
                      : "Type prescribed medicines, dosages, and administration route here (e.g. Meloxicam 0.5mg/kg SC OD for 3 days; Potassium Permanganate 0.01% mouth wash BID)..."
                  }
                  className={`w-full border rounded-xl p-3 text-xs focus:outline-none font-medium ${
                    !canEdit
                      ? "bg-slate-50 border-slate-200 text-slate-500 cursor-not-allowed"
                      : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                  }`}
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-1 no-print">
                <button
                  type="button"
                  disabled={updating || !canEdit}
                  onClick={() => savePrescriptionAndNotes(prescription, clinicalAdvice)}
                  className={`px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                    !canEdit
                      ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                      : "bg-[#00875A] hover:bg-[#007048] text-white"
                  }`}
                >
                  {updating ? "Saving..." : "💾 Save Prescription"}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold text-xs shadow-2xs transition cursor-pointer flex items-center gap-2"
                >
                  <span>📄</span> Export Official PDF Dossier
                </button>
                <button
                  type="button"
                  onClick={handleSendSMS}
                  disabled={!canEdit || isAssignedToOther}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs transition cursor-pointer flex items-center gap-2 shadow-2xs"
                >
                  <span>📱</span> {smsSent ? "✓ SMS Sent" : "Send SMS to Farmer"}
                </button>
                {!isResolved && canEdit && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange('resolved')}
                    className="px-5 py-2.5 rounded-xl bg-[#0B2540] hover:bg-[#12365A] text-white font-bold text-xs transition cursor-pointer flex items-center gap-2 shadow-xs"
                  >
                    <span>✓</span> Mark Case Resolved
                  </button>
                )}
              </div>
            </div>

            {/* Audit Trail Card */}
            <div className="bg-white p-5 sm:p-6 rounded-xl border border-slate-300 shadow-sm space-y-4 text-slate-900">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>📜</span>
                <span>Response Audit Trail & Transition Log</span>
              </h2>

              <div className="space-y-3">
                {report.events && report.events.length > 0 ? (
                  report.events.map((ev, idx) => (
                    <div key={ev.id || idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-mono text-[10px] font-bold uppercase border border-emerald-200">
                            {ev.event_type.replace(/_/g, ' ')}
                          </span>
                          <span className="font-bold text-slate-900">
                            {ev.from_status ? `${ev.from_status} → ${ev.to_status}` : ev.to_status}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500">
                          {new Date(ev.created_at).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-slate-700 text-[11px]">{ev.notes}</p>
                      <div className="text-[10px] text-slate-500 font-medium">
                        Actor: {ev.actor_name || "System"} {ev.actor_role ? `(${ev.actor_role})` : ""}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                    Case initiated under Initial Syndromic Ingestion. Transition events will log here automatically.
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* Right Column (1 Col): Geospatial Intelligence & Box 2 Clinical Notes */}
          <div className="space-y-6">

            {/* Geospatial Intelligence Card */}
            <div className="bg-white p-5 rounded-xl border border-slate-300 shadow-sm space-y-3 text-slate-900">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span>📍</span>
                <span>Geospatial Intelligence</span>
              </h3>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs text-slate-700">
                <div><strong className="text-slate-500">Village:</strong> <span className="font-semibold text-slate-900">{report.location?.village || "Wagholi"}</span></div>
                <div><strong className="text-slate-500">Block / Taluka:</strong> <span className="font-semibold text-slate-900">{report.location?.block || "Haveli"}</span></div>
                <div><strong className="text-slate-500">District:</strong> <span className="font-semibold text-slate-900">{report.location?.district || "Pune"}</span></div>
                <div className="font-mono text-teal-800 text-[11px] font-bold">
                  Coordinates: {caseLat.toFixed(4)}, {caseLng.toFixed(4)}
                </div>
              </div>

              <Link
                to={`/map?caseId=${encodeURIComponent(report.id || id)}&lat=${caseLat}&lng=${caseLng}`}
                className="no-print w-full py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-2xs group"
              >
                <span>📍</span>
                <span>Inspect Case on GIS Map</span>
                <span className="group-hover:translate-x-0.5 transition-transform">→</span>
              </Link>
            </div>

            {/* BOX 2: CLINICAL NOTES & FARMER ADVISORY BOX */}
            <div className="bg-white p-5 rounded-xl border border-slate-300 shadow-sm space-y-3.5 text-slate-900">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span>👨‍⚕️</span>
                <span>Clinical Notes & Farmer Advisory</span>
              </h3>

              <div className="space-y-1.5 no-print">
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                  Insert Quick Action:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    "Clinical sample collected and dispatched to DIL",
                    "Ring vaccination protocol recommended in 3 km zone",
                    "Farmer advised strict shed isolation & disinfection",
                    "Supportive antiseptic mouthwash prescribed"
                  ].map(action => (
                    <button
                      key={action}
                      type="button"
                      disabled={!canEdit}
                      onClick={() => setClinicalAdvice(prev => prev ? `${prev}\n• ${action}` : `• ${action}`)}
                      className="px-2 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg text-[11px] text-slate-700 font-medium transition cursor-pointer"
                    >
                      + {action}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                rows={6}
                value={clinicalAdvice}
                disabled={!canEdit}
                onChange={(e) => setClinicalAdvice(e.target.value)}
                placeholder={
                  isResolved
                    ? "Case is closed and resolved. Clinical notes are archived in read-only mode."
                    : isAssignedToOther
                    ? `Case is assigned to Dr. ${report.assignedVetName}. Clinical notes are read-only.`
                    : "Type clinical notes, diagnostic updates, or treatment instructions..."
                }
                className={`w-full border rounded-xl p-3 text-xs focus:outline-none font-medium ${
                  !canEdit
                    ? "bg-slate-50 border-slate-200 text-slate-500 cursor-not-allowed"
                    : "bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                }`}
              />

              <div className="flex gap-2 no-print">
                <button
                  type="button"
                  disabled={updating || !canEdit}
                  onClick={() => savePrescriptionAndNotes(prescription, clinicalAdvice)}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-bold shadow-xs transition ${
                    !canEdit
                      ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                      : "bg-[#00875A] hover:bg-[#007048] text-white cursor-pointer"
                  }`}
                >
                  {isResolved
                    ? "Case Resolved (Locked)"
                    : isAssignedToOther
                    ? "Read-Only Notes"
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
                      ? "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                      : "bg-white hover:bg-slate-50 text-slate-700 border-slate-300 cursor-pointer shadow-2xs"
                  }`}
                  title="Send Advisory SMS to Farmer"
                >
                  {isAssignedToOther ? "🔒 Locked" : smsSent ? "✓ Sent!" : "📱 SMS"}
                </button>
              </div>

              {/* Clean divider */}
              <div className="pt-1 border-t border-slate-100" />
            </div>

          </div>

        </div>

      </main>

      {/* Modals rendered directly into document.body via Portal */}
      {activeModal && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          {activeModal === 'sample' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto animate-scale-up text-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>🧪</span> Record Sample Collection
                </h3>
                <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-700 text-base font-bold cursor-pointer">✕</button>
              </div>

              <form onSubmit={handleRecordSampleSubmit} className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Sample Type</label>
                  <select
                    value={sampleForm.sample_type}
                    onChange={(e) => setSampleForm({ ...sampleForm, sample_type: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium focus:border-emerald-600"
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
                  <label className="block text-slate-700 font-bold mb-1">Sample Tracking ID</label>
                  <input
                    type="text"
                    required
                    value={sampleForm.sample_id}
                    onChange={(e) => setSampleForm({ ...sampleForm, sample_id: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-teal-800 font-mono font-bold focus:border-emerald-600"
                    placeholder="e.g. SMP-2026-0021"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Collection Notes</label>
                  <textarea
                    rows={3}
                    value={sampleForm.notes}
                    onChange={(e) => setSampleForm({ ...sampleForm, notes: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium focus:border-emerald-600"
                    placeholder="Aseptic collection notes, cold chain status, etc."
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl border border-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updating}
                    className="flex-1 py-2.5 bg-[#9333EA] hover:bg-[#7E22CE] text-white font-bold rounded-xl shadow-md cursor-pointer"
                  >
                    {updating ? "Saving..." : "Save Sample"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeModal === 'referral' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto animate-scale-up text-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>📤</span> Diagnostic Laboratory Referral
                </h3>
                <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-700 text-base font-bold cursor-pointer">✕</button>
              </div>

              <form onSubmit={handleRecordReferralSubmit} className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Destination Laboratory</label>
                  <input
                    type="text"
                    required
                    value={referralForm.lab_name}
                    onChange={(e) => setReferralForm({ ...referralForm, lab_name: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-bold focus:border-amber-600"
                    placeholder="e.g. District Veterinary Diagnostic Laboratory"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Referral / Dispatch Number</label>
                  <input
                    type="text"
                    required
                    value={referralForm.referral_number}
                    onChange={(e) => setReferralForm({ ...referralForm, referral_number: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-amber-700 font-mono font-bold focus:border-amber-600"
                    placeholder="e.g. REF-2026-0048"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Referral Instructions / Transit Mode</label>
                  <textarea
                    rows={3}
                    value={referralForm.notes}
                    onChange={(e) => setReferralForm({ ...referralForm, notes: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium focus:border-amber-600"
                    placeholder="Cold chain transport via courier on ice packs for urgent RT-PCR assay."
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl border border-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updating}
                    className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl shadow-md cursor-pointer"
                  >
                    {updating ? "Saving..." : "Dispatch Referral"}
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeModal === 'result' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto animate-scale-up text-slate-900">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>🔬</span> Record Official Diagnostic Report
                </h3>
                <button onClick={() => setActiveModal(null)} className="text-slate-400 hover:text-slate-700 text-base font-bold cursor-pointer">✕</button>
              </div>

              <form onSubmit={handleRecordResultSubmit} className="space-y-3.5 text-xs">
                <div>
                  <label className="block text-slate-700 font-bold mb-2">Diagnostic Test Outcome</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'positive', label: 'Positive', color: 'border-rose-400 text-rose-700 bg-rose-50' },
                      { id: 'negative', label: 'Negative', color: 'border-emerald-400 text-emerald-700 bg-emerald-50' },
                      { id: 'inconclusive', label: 'Inconclusive', color: 'border-amber-400 text-amber-700 bg-amber-50' }
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setResultForm({ ...resultForm, lab_result: opt.id })}
                        className={`py-2.5 px-2 rounded-xl border text-center font-bold text-xs cursor-pointer transition ${
                          resultForm.lab_result === opt.id
                            ? `${opt.color} ring-2 ring-emerald-500/20 shadow-xs`
                            : 'bg-slate-50 border-slate-300 text-slate-600 hover:bg-white hover:text-slate-900'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {resultForm.lab_result === 'positive' && (
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Confirmed Pathogen / Disease</label>
                    <input
                      type="text"
                      required
                      value={resultForm.confirmed_disease}
                      onChange={(e) => setResultForm({ ...resultForm, confirmed_disease: e.target.value })}
                      className="w-full bg-white border border-rose-300 rounded-xl p-2.5 text-rose-700 font-bold focus:border-rose-500"
                      placeholder="e.g. foot_and_mouth, anthrax, lumpy_skin"
                    />
                    <span className="text-[10px] text-slate-500 mt-0.5 block">
                      Suspected intake was: {prediction?.disease}
                    </span>
                  </div>
                )}

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Diagnostic Assay / Methodology</label>
                  <input
                    type="text"
                    value={resultForm.test_method}
                    onChange={(e) => setResultForm({ ...resultForm, test_method: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium focus:border-emerald-600"
                    placeholder="e.g. Real-Time RT-PCR, ELISA, Microscopy"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Laboratory Comments & Clinical Interpretation</label>
                  <textarea
                    rows={3}
                    value={resultForm.result_notes}
                    onChange={(e) => setResultForm({ ...resultForm, result_notes: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium focus:border-emerald-600"
                    placeholder="Diagnostic titer values, serotype notes, containment recommendations."
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl border border-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updating}
                    className="flex-1 py-2.5 bg-[#00875A] hover:bg-[#007048] text-white font-bold rounded-xl shadow-md cursor-pointer"
                  >
                    {updating ? "Saving..." : "Save Lab Report"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>,
        document.body
      )}

    </div>
  );
}
