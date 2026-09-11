import React from 'react';

/**
 * PashuRaksha Official Emblem
 * Problem Statement: AI-based Livestock Morbidity Surveillance & Early Outbreak Warning (SIH128)
 * Visual Elements:
 *  1. Bovine/Livestock Head & Horns (Pashu / Cattle / Buffalo)
 *  2. Veterinary Health Cross (Clinical Diagnostics & Treatment)
 *  3. Biosecurity Radar Pulse & Protective Shield (Surveillance & Early Warning)
 */
export default function PashuRakshaLogo({ className = "w-8 h-8", variant = "filled" }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="PashuRaksha - National Animal Health Surveillance Emblem"
    >
      <defs>
        {/* Deep Emerald-to-Teal Gradient */}
        <linearGradient id="prShieldGrad" x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10b981" />
          <stop offset="50%" stopColor="#059669" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>

        {/* Glow Filter */}
        <filter id="prGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2" result="blur" />
          <feComposite in="SourceGraphic" in2="blur" operator="over" />
        </filter>
      </defs>

      {/* Outer Surveillance Radar Arcs (Early Warning Pulse) */}
      <path
        d="M10 20C13 13 22 8 32 8C42 8 51 13 54 20"
        stroke="#34d399"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeDasharray="1 5"
        opacity="0.75"
      />
      <path
        d="M6 24C10 13 20 6 32 6C44 6 54 13 58 24"
        stroke="#10b981"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeDasharray="2 6"
        opacity="0.5"
      />

      {/* Protective Biosecurity Shield Body */}
      <path
        d="M32 10C21 10 14 15 14 26C14 42 26 53 32 58C38 53 50 42 50 26C50 15 43 10 32 10Z"
        fill="url(#prShieldGrad)"
        stroke="#6ee7b7"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Stylized Bovine / Livestock Horns (Symmetric curved horns curving outward and up) */}
      <path
        d="M20 28C18 20 23 15 28 17C26 21 27 25 32 27C37 25 38 21 36 17C41 15 46 20 44 28"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Bovine Forehead Contour */}
      <path
        d="M26 27C28 29 36 29 38 27L36 34C34 36 30 36 28 34Z"
        fill="#ffffff"
        fillOpacity="0.25"
      />

      {/* Central Veterinary Cross (Clinical Medicine & Diagnostics) */}
      <path
        d="M32 30V46M24 38H40"
        stroke="#ffffff"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Golden Vital Heartbeat / Surveillance Dot */}
      <circle cx="32" cy="38" r="2.2" fill="#fbbf24" />
      
      {/* Lower Shield Accent (Sentinel Base) */}
      <path
        d="M26 50C29 53 32 55 32 55C32 55 35 53 38 50"
        stroke="#a7f3d0"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
