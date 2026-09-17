import React from 'react';

export function StateEmblem({ className = "w-8 h-10" }) {
  return (
    <div className={`flex flex-col items-center justify-center shrink-0 ${className}`}>
      {/* Official styled Lion Capital Silhouette Vector */}
      <svg viewBox="0 0 100 130" className="w-full h-full text-[#333333]" fill="currentColor">
        {/* Three Lions Heads */}
        {/* Center Lion */}
        <path d="M50 12 C44 12, 38 16, 38 24 C38 28, 40 32, 42 35 C38 38, 36 44, 38 52 C39 56, 42 60, 46 62 L46 68 C44 70, 42 72, 40 76 L60 76 C58 72, 56 70, 54 68 L54 62 C58 60, 61 56, 62 52 C64 44, 62 38, 58 35 C60 32, 62 28, 62 24 C62 16, 56 12, 50 12 Z" fill="#262626"/>
        <circle cx="45" cy="24" r="2.5" fill="#FFFFFF"/>
        <circle cx="55" cy="24" r="2.5" fill="#FFFFFF"/>
        <path d="M47 30 Q50 33 53 30" stroke="#FFFFFF" strokeWidth="1.5" fill="none" strokeLinecap="round"/>

        {/* Left Lion Profile */}
        <path d="M36 26 C30 26, 22 30, 22 38 C22 43, 25 48, 28 52 C26 56, 26 62, 30 68 L38 68 C36 64, 36 60, 36 56 C34 50, 34 44, 36 40 Z" fill="#383838"/>
        <circle cx="27" cy="36" r="2" fill="#FFFFFF"/>

        {/* Right Lion Profile */}
        <path d="M64 26 C70 26, 78 30, 78 38 C78 43, 75 48, 72 52 C74 56, 74 62, 70 68 L62 68 C64 64, 64 60, 64 56 C66 50, 66 44, 64 40 Z" fill="#383838"/>
        <circle cx="73" cy="36" r="2" fill="#FFFFFF"/>

        {/* Abacus Base / Ashoka Chakra */}
        <rect x="18" y="76" width="64" height="12" rx="3" fill="#1C1C1C"/>
        <circle cx="50" cy="82" r="5" fill="#FFFFFF"/>
        <circle cx="50" cy="82" r="4" fill="#0D47A1"/>
        <circle cx="50" cy="82" r="1.5" fill="#FFFFFF"/>

        {/* Galloping Horse & Bull accents */}
        <ellipse cx="30" cy="82" rx="4" ry="2" fill="#FFFFFF"/>
        <ellipse cx="70" cy="82" rx="4" ry="2" fill="#FFFFFF"/>

        {/* Bell Lotus Pedestal */}
        <path d="M22 88 Q50 94 78 88 L74 98 Q50 102 26 98 Z" fill="#2E2E2E"/>

        {/* Satyameva Jayate (सत्यमेव जयते) */}
        <text x="50" y="116" textAnchor="middle" fontSize="11" fontWeight="bold" fontFamily="serif" fill="#1A1A1A">
          सत्यमेव जयते
        </text>
      </svg>
    </div>
  );
}

export function DahdLogo({ className = "w-9 h-9" }) {
  return (
    <div className={`rounded-full bg-white border border-[#0D6938]/30 shadow-xs p-1 flex items-center justify-center shrink-0 ${className}`}>
      <svg viewBox="0 0 48 48" className="w-full h-full" fill="none">
        {/* Outer Circular Ring with National Colors */}
        <circle cx="24" cy="24" r="22" stroke="#0D6938" strokeWidth="2" fill="#F4FAF6" />
        <path d="M10 24 A14 14 0 0 1 38 24" stroke="#FF9933" strokeWidth="2" strokeLinecap="round" />
        <path d="M10 24 A14 14 0 0 0 38 24" stroke="#138808" strokeWidth="2" strokeLinecap="round" />

        {/* Center Cow & Calf silhouette symbol */}
        <path d="M34 20 C32 18 30 18 28 19 L25 17 C24 16 22 17 22 18 L21 21 L18 21 C16 21 15 22 15 24 L16 29 L18 29 L18 33 L21 33 L21 29 L26 29 L26 33 L29 33 L29 27 C31 27 33 25 34 23 Z" fill="#0D6938"/>
        <circle cx="31" cy="20" r="1.5" fill="#FFFFFF"/>

        {/* DAHD Text on Top */}
        <text x="24" y="14" textAnchor="middle" fontSize="5" fontWeight="bold" fill="#0D6938">
          DAHD
        </text>
      </svg>
    </div>
  );
}
