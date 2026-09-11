import React from 'react';
import { Link } from 'react-router-dom';

export default function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-12 space-y-8 text-slate-700 dark:text-slate-300 text-xs sm:text-sm leading-relaxed">
      
      {/* Header */}
      <div className="border-b border-emerald-500/20 pb-6 space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold text-xs">
          Statutory Regulatory Framework
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Terms of Service & Statutory Operational Mandate
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Last revised: September 2026 • Compliant with Veterinary Council of India (VCI) Guidelines & Epidemiological Standards
        </p>
      </div>

      {/* Sections */}
      <div className="space-y-6">
        
        <div className="van-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>1.</span> Institutional Scope & Platform Purpose
          </h2>
          <p>
            The <strong>PashuRaksha</strong> platform operates as an epizootiological decision-support, early-warning syndromic surveillance, and containment cluster dispatch framework for veterinary authorities and agricultural producers.
          </p>
        </div>

        <div className="van-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>2.</span> Veterinary Council of India (VCI) Licensure Mandate
          </h2>
          <p>
            Access to diagnostic override controls, formal outbreak containment radius dispatch, and emergency advisory broadcast features is strictly restricted to Registered Veterinary Practitioners holding active licensure under the <strong>Indian Veterinary Council Act, 1984 (Act No. 52 of 1984)</strong>. Unlicensed or unauthorized attempts to alter field containment designations or dispatch regulatory advisories constitute an offense under applicable administrative law.
          </p>
        </div>

        <div className="van-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>3.</span> Algorithmic Differential Diagnostic Disclaimer
          </h2>
          <p>
            Automated image classification models and syndromic scoring indices provided via the system serve exclusively as differential diagnostic aids. In conformity with national veterinary epidemiology operational protocols, algorithmic predictions do not supersede definitive clinical evaluation, serological verification, or laboratory molecular confirmatory assays (PCR / ELISA).
          </p>
        </div>

        <div className="van-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>4.</span> Statutory Disease Notification Obligations
          </h2>
          <p>
            Under Section 4 of the <em>Prevention and Control of Infectious and Contagious Diseases in Animals Act, 2009</em>, every field practitioner and registered livestock owner is legally bound to notify the competent veterinary authority of any suspected scheduled disease outbreak without delay. Submission of falsified epidemiological records or intentional misrepresentation of syndromic mortality is strictly prohibited.
          </p>
        </div>

        <div className="van-card p-6 space-y-3">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>5.</span> Telecommunications & Automated Broadcast Compliance
          </h2>
          <p>
            SMS alerts, ring-quarantine warnings, and advisory bulletins transmitted via the National Epizootic SMS Gateway (1962 integration) are governed by the Telecom Regulatory Authority of India (TRAI) transactional messaging regulations. Officers issuing containment advisories verify jurisdictional applicability prior to dispatch.
          </p>
        </div>

      </div>

      <div className="pt-4 border-t border-emerald-500/20 flex items-center justify-between text-xs">
        <Link to="/contact" className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline">
          ← Contact Veterinary Legal & Compliance Cell
        </Link>
        <Link to="/privacy" className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline">
          Read Data Privacy Policy (DPDP Act 2023) →
        </Link>
      </div>

    </div>
  );
}
