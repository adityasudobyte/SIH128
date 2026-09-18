import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import PashuRakshaLogo from './PashuRakshaLogo';

export default function VetSidebar({ collapsed = false, onToggle = () => {} }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    {
      to: "/dashboard",
      label: "Command Console",
      shortLabel: "Console",
      icon: (
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      )
    },
    {
      to: "/map",
      label: "Geospatial Map",
      shortLabel: "Map",
      icon: (
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" />
          <line x1="9" y1="3" x2="9" y2="18" />
          <line x1="15" y1="6" x2="15" y2="21" />
        </svg>
      )
    },
    {
      to: "/cases",
      label: "Case Registry",
      shortLabel: "Cases",
      icon: (
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
          <path d="M9 14h6" />
          <path d="M9 18h4" />
          <path d="M9 10h6" />
        </svg>
      )
    },
    {
      to: "/outbreaks",
      label: "Outbreak Records",
      shortLabel: "Outbreaks",
      badge: "ACTIVE",
      icon: (
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
      )
    },
    {
      to: "/herds",
      label: "Herd Registry",
      shortLabel: "Herds",
      icon: (
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <circle cx="12" cy="11" r="3" />
        </svg>
      )
    }
  ];

  const initials = user?.name
    ? user.name
        .replace(/^(dr\.|dr)\s+/i, '')
        .split(' ')
        .map(n => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'VO';

  return (
    <aside
      className={`h-full select-none shrink-0 transition-all duration-200 ease-in-out flex flex-col justify-between z-40 bg-white border-r border-slate-200 text-slate-800 shadow-xs ${
        collapsed ? 'w-16' : 'w-60'
      }`}
    >
      {/* Top Section: Brand + Officer Profile + Nav Links */}
      <div className="flex flex-col min-h-0">
        
        {/* Brand Header: Click logo or whole header to expand/collapse */}
        <div
          onClick={onToggle}
          title={collapsed ? "Click logo to expand sidebar" : "Click logo to collapse sidebar"}
          className={`p-3.5 border-b border-slate-200 flex items-center cursor-pointer hover:bg-slate-50 transition ${
            collapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!collapsed ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <PashuRakshaLogo className="w-7 h-7 shrink-0 text-emerald-600 drop-shadow-xs" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-black text-sm text-slate-900 tracking-tight">PashuRaksha</span>
                  <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 font-mono text-[9px] font-bold border border-emerald-300">
                    CMD
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 font-medium truncate">
                  Veterinary Authority
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center group" title="Click to expand sidebar">
              <PashuRakshaLogo className="w-7 h-7 text-emerald-600 drop-shadow-xs group-hover:scale-110 transition-transform" />
            </div>
          )}

          {!collapsed && (
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0 ml-1" />
          )}
        </div>

        {/* Officer Credential Card */}
        <div className="p-2.5 border-b border-slate-200">
          {!collapsed ? (
            <div className="bg-slate-50 p-2 rounded-xl border border-slate-200 flex items-center gap-2.5 shadow-2xs">
              <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 truncate">
                  {user?.name || 'Dr. Rajesh Kulkarni'}
                </div>
                <div className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                  <span>📍 {user?.district || 'Pune'}</span>
                  <span className="px-1 py-0.1 rounded bg-emerald-100 text-emerald-800 text-[8px] font-bold">
                    Lead
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex justify-center" title={user?.name || 'Veterinary Officer'}>
              <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white font-bold text-xs flex items-center justify-center shadow-xs">
                {initials}
              </div>
            </div>
          )}
        </div>

        {/* Navigation Items */}
        <nav className="p-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center rounded-xl font-bold transition-all text-xs cursor-pointer ${
                  collapsed
                    ? 'justify-center p-2.5'
                    : 'px-3 py-2.5 gap-3'
                } ${
                  isActive
                    ? 'bg-[#00875A] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className={`shrink-0 ${isActive ? 'text-white' : 'text-slate-500'}`}>
                    {item.icon}
                  </span>
                  {!collapsed && (
                    <span className="truncate flex-1 font-bold">
                      {item.label}
                    </span>
                  )}
                  {!collapsed && item.badge && (
                    <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-black bg-rose-100 text-rose-700 border border-rose-200 shrink-0">
                      {item.badge}
                    </span>
                  )}
                  {collapsed && item.badge && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Bottom Section: Pipeline Health + Sign Out */}
      <div className="p-2.5 border-t border-slate-200 space-y-2">
        {!collapsed ? (
          <>
            <div className="px-2 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-[10px] space-y-0.5">
              <div className="flex items-center justify-between font-bold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>AI Pipeline</span>
                </span>
                <span className="text-emerald-700 font-mono">Online (14ms)</span>
              </div>
              <div className="text-slate-500 truncate">
                Spatial Registry: Synchronized
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2 px-3 rounded-xl border border-rose-200 bg-rose-50/60 hover:bg-rose-100 text-rose-700 font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Sign Out</span>
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500" title="Telemetry Online" />
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 transition cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
