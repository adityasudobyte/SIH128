import React from 'react';
import { Link } from 'react-router-dom';

export default function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12 space-y-8 text-slate-700 dark:text-slate-300 text-xs sm:text-sm leading-relaxed">
      
      {/* Header */}
      <div className="border-b border-emerald-500/20 pb-6 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold text-xs">
          National Data Governance Framework
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Privacy Policy & Epizootic Telemetry Governance
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Last revised: September 2026 • Compliant with Digital Personal Data Protection (DPDP) Act 2023
        </p>
      </div>

      {/* Sections */}
      <div className="space-y-6">
        
        <div className="van-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>1.</span> Information Gathered & Epizootic Telemetry
          </h2>
          <p>
            PashuRaksha collects and processes telemetry strictly for veterinary syndromic surveillance, including:
          </p>
          <ul className="list-disc pl-5 space-y-1 text-slate-600 dark:text-slate-400">
            <li><strong>Producer Identifiers:</strong> Mobile phone number, village/taluka jurisdiction, and authorized livestock herd tags.</li>
            <li><strong>Geolocational Telemetry:</strong> Latitude and longitude coordinates captured at the point of syndromic symptom recording to establish cluster centroids.</li>
            <li><strong>Clinical Media:</strong> Photographic records of lesion pathology, cutaneous symptoms, or mucous membranes submitted for algorithmic differential classification.</li>
            <li><strong>Veterinary Practitioner Logs:</strong> VCI registration numbers, authentication timestamps, and administrative audit trails.</li>
          </ul>
        </div>

        <div className="van-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>2.</span> Lawful Processing under DPDP Act 2023
          </h2>
          <p>
            In accordance with Section 7 of the Digital Personal Data Protection Act, 2023, data processing within PashuRaksha is categorized under legitimate institutional uses for <em>epidemiological emergency prevention, public health and biosecurity safeguarding, and state livestock disaster management</em>.
          </p>
        </div>

        <div className="van-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>3.</span> Spatial Anonymization & Public Reporting
          </h2>
          <p>
            On publicly accessible surveillance maps and summary feeds, producer identities and exact homestead coordinates are obfuscated using spatial jitter algorithms and centroid clustering to preserve producer confidentiality while maintaining epidemiological density utility.
          </p>
        </div>

        <div className="van-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>4.</span> Data Retention & Cryptographic Architecture
          </h2>
          <p>
            All telemetry is stored in secure relational databases hosted within sovereign Indian cloud infrastructure. Data at rest is secured via AES-256 encryption, and telemetry transmission utilizes TLS 1.3 cryptographic tunnels. Epizootic records are preserved for a period of ten (10) operational years in alignment with statutory longitudinal epidemiological research mandates.
          </p>
        </div>

        <div className="van-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>5.</span> Grievance Officer & Data Redressal
          </h2>
          <p>
            Inquiries regarding personal telemetry or correction of producer registry records may be addressed to:
          </p>
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-mono space-y-1">
            <div>Data Protection Officer (DPO) — PashuRaksha Command</div>
            <div>Central Epizootic Surveillance Authority, Krishi Bhawan, New Delhi</div>
            <div>Email: privacy@pashuraksha.gov.in | Grievance Helpline: 1962</div>
          </div>
        </div>

      </div>

      <div className="pt-4 border-t border-emerald-500/20 flex items-center justify-between text-xs">
        <Link to="/terms" className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline">
          ← View Terms of Service
        </Link>
        <Link to="/contact" className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline">
          Epizootic Support Desk →
        </Link>
      </div>

    </div>
  );
}
