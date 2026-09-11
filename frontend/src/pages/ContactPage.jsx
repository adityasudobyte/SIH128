import React, { useState } from 'react';
import { Link } from 'react-router-dom';

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: '',
    designation: 'Jurisdictional Veterinary Officer',
    email: '',
    phone: '',
    subject: 'Epizootiological Cluster Verification',
    message: ''
  });
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
  };

  const faqs = [
    {
      q: "How are urgent epizootic notifications escalated to district authorities?",
      a: "When a field morbidity report exhibits an AI syndromic confidence index above 85% or indicates high-consequence pathotypes (such as LSD, FMD, or Anthrax), the system automatically triggers an urgent alert on the Epizootic Command Dashboard and logs an emergency dispatch ticket to the jurisdictional nodal officer."
    },
    {
      q: "What is the statutory role of the 1962 Toll-Free Helpline?",
      a: "Toll-Free 1962 (Pashu Sanjeevani) serves as the primary Government of India rapid-response tele-veterinary channel, linking producers with local Mobile Veterinary Units (MVUs) and field veterinary officers in real time."
    },
    {
      q: "How does PashuRaksha protect producer and geolocational telemetry data?",
      a: "All producer records, animal identifiers, and geospatial coordinates are stored under strict compliance with the Digital Personal Data Protection (DPDP) Act 2023 and encrypted at rest and in transit via TLS 1.3 / AES-256."
    }
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12 space-y-8">
      
      {/* Page Header */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <span>🏛️</span> Central Epizootic Technical & Operational Assistance
        </div>
        <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Veterinary Epizootic Helpline & Grievance Redressal
        </h1>
        <p className="max-w-2xl mx-auto text-sm text-slate-600 dark:text-slate-300">
          Statutory support desk for Field Veterinary Officers, Animal Husbandry Officers, and Regional Epizootic Surveillance Taskforces.
        </p>
      </div>

      {/* Emergency Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        <div className="van-card p-6 space-y-3 border-emerald-500/30">
          <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-xl text-red-500">
            📞
          </div>
          <div className="text-xs uppercase font-bold text-red-600 dark:text-red-400 tracking-wider">
            24x7 Emergency Rapid Response
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white">
            1962
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            National Livestock Emergency Helpline (Pashu Sanjeevani) for immediate mobile unit mobilization.
          </p>
          <a
            href="tel:1962"
            className="inline-block mt-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition"
          >
            Dial 1962 Now →
          </a>
        </div>

        <div className="van-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-xl text-emerald-500">
            🏢
          </div>
          <div className="text-xs uppercase font-bold text-emerald-700 dark:text-emerald-400 tracking-wider">
            Jurisdictional Headquarters
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            Central Epizootic Command
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Krishi Bhawan, Dr. Rajendra Prasad Road, New Delhi 110001<br />
            Regional Office: Central Animal Health Directorate, Pune 411067
          </p>
          <div className="text-xs font-mono text-emerald-600 dark:text-emerald-400">
            contact@pashuraksha.gov.in
          </div>
        </div>

        <div className="van-card p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-xl text-blue-500">
            🛰️
          </div>
          <div className="text-xs uppercase font-bold text-blue-600 dark:text-blue-400 tracking-wider">
            Technical & GIS Mesh Support
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            Spatial GIS Vector Ops Desk
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            For PostGIS spatial telemetry synchronization, SMS gateway diagnostics, or algorithmic differential calibration.
          </p>
          <div className="text-xs font-mono text-blue-600 dark:text-blue-400">
            ops@pashuraksha.gov.in
          </div>
        </div>

      </div>

      {/* Contact Form & Information */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        <div className="lg:col-span-7 van-card p-6 sm:p-8 space-y-6">
          <div className="border-b border-emerald-500/10 pb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Official Grievance & Technical Dispatch Ticket
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Field veterinary officers and administrative personnel may submit priority dispatch requests below.
            </p>
          </div>

          {submitted ? (
            <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-3">
              <div className="text-3xl">✅</div>
              <h3 className="text-base font-bold text-emerald-700 dark:text-emerald-300">
                Official Dispatch Registered Successfully
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Ticket Reference: <span className="font-mono font-bold">GOI-EPZ-2026-9182</span>. A jurisdictional nodal coordinator will review this within 2 hours.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="mt-4 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition"
              >
                Submit Another Request
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Official Name / Rank
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Dr. Rajesh Deshmukh"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Departmental Designation
                  </label>
                  <select
                    value={formData.designation}
                    onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option>Jurisdictional Veterinary Officer (JVO)</option>
                    <option>Livestock Development Officer (LDO)</option>
                    <option>District Animal Husbandry Officer (DAHO)</option>
                    <option>Producer Cooperative Representative</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Official Email ID
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="officer.vet@gov.in"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Contact Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+91 98220 12345"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subject / Epizootic Jurisdiction
                </label>
                <input
                  type="text"
                  required
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Technical or Epidemiological Brief
                </label>
                <textarea
                  rows={4}
                  required
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Detail the case observation, cluster boundary question, or spatial mesh issue..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-emerald-500/20 bg-white dark:bg-[#061A14] text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider shadow-lg shadow-emerald-900/30 transition cursor-pointer"
              >
                Submit Official Grievance Ticket →
              </button>
            </form>
          )}

        </div>

        {/* FAQs */}
        <div className="lg:col-span-5 space-y-4">
          <div className="van-card p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>📋</span> Standard Operational FAQs
            </h3>
            <div className="space-y-4">
              {faqs.map((faq, idx) => (
                <div key={idx} className="border-b border-emerald-500/10 pb-3 last:border-none last:pb-0 space-y-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {faq.q}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {faq.a}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/20 text-xs text-slate-600 dark:text-slate-300 space-y-2">
            <div className="font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <span>🛡️</span> Statutory Notification
            </div>
            <p className="text-[11px] leading-relaxed">
              Under the Prevention and Control of Infectious and Contagious Diseases in Animals Act, 2009, veterinarians must report any suspected notifiable outbreak immediately.
            </p>
          </div>
        </div>

      </div>

    </div>
  );
}
