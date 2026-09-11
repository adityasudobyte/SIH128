import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function VetSidebar({ collapsed, onToggle }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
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
      label: "Epizootic Alerts",
      shortLabel: "Alerts",
      badge: "Active",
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
      label: "Livestock Herds",
      shortLabel: "Herds",
      icon: (
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <circle cx="12" cy="11" r="3" />
        </svg>
      )
    }
  ];

  // Derive officer initials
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
      className={`h-screen select-none shrink-0 transition-all duration-300 ease-in-out flex flex-col justify-between z-40 bg-white/95 dark:bg-[#071F18]/95 backdrop-blur-xl border-r border-slate-200/90 dark:border-emerald-500/20 text-slate-800 dark:text-slate-100 shadow-xl ${
        collapsed ? 'w-18' : 'w-64'
      }`}
    >
      {/* Top Header: Gemini-style Hamburger Toggle & Brand */}
      <div>
        <div className={`h-16 px-3.5 flex items-center border-b border-slate-200/80 dark:border-emerald-500/15 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}>
          {/* Collapsed State: Centered Hamburger Toggle */}
          {collapsed ? (
            <button
              type="button"
              onClick={onToggle}
              title="Expand sidebar"
              className="p-2.5 rounded-xl text-slate-500 hover:text-slate-900 dark:text-emerald-400/80 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-emerald-500/15 transition cursor-pointer flex items-center justify-center"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                <line x1="3" y1="6" x2="21" y2="6" strokeLinecap="round" />
                <line x1="3" y1="12" x2="21" y2="12" strokeLinecap="round" />
                <line x1="3" y1="18" x2="21" y2="18" strokeLinecap="round" />
              </svg>
            </button>
          ) : (
            <>
              {/* Expanded State: Hamburger Button + Brand Info */}
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={onToggle}
                  title="Collapse sidebar"
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-emerald-400/80 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-emerald-500/15 transition cursor-pointer shrink-0"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.2">
                    <line x1="3" y1="6" x2="21" y2="6" strokeLinecap="round" />
                    <line x1="3" y1="12" x2="21" y2="12" strokeLinecap="round" />
                    <line x1="3" y1="18" x2="21" y2="18" strokeLinecap="round" />
                  </svg>
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white truncate">
                      PashuRaksha
                    </span>
                    <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                      CMD
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-400 font-medium truncate">
                    Veterinary Authority
                  </div>
                </div>
              </div>

              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" title="System Operational" />
            </>
          )}
        </div>

        {/* Officer Profile Badge */}
        <div className={`p-3 border-b border-slate-200/80 dark:border-emerald-500/15 ${collapsed ? 'text-center' : ''}`}>
          {!collapsed ? (
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-[#0B251D]/60 border border-slate-200/80 dark:border-emerald-500/20">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white font-black text-xs flex items-center justify-center shadow-md shadow-emerald-950/40 shrink-0 border border-emerald-400/30">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {user?.name || 'Veterinary Officer'}
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400 truncate">
                    📍 {user?.district || 'Zone Authority'}
                  </span>
                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    Lead
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex justify-center" title={`${user?.name || 'Veterinary Officer'} (District: ${user?.district || 'Zone'})`}>
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-800 text-white font-black text-xs flex items-center justify-center shadow-md border border-emerald-400/30">
                {initials}
              </div>
            </div>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="p-2.5 space-y-1.5">
          {navItems.map((item) => {
            const active = location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(item.to));
            return (
              <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-xs transition-all duration-150 ${
                  active
                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-900/30 font-bold"
                    : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-emerald-500/10"
                } ${collapsed ? 'justify-center px-2' : ''}`}
              >
                <span className={active ? 'text-white' : 'text-slate-400 dark:text-emerald-400/80 group-hover:text-emerald-600'}>
                  {item.icon}
                </span>

                {!collapsed && (
                  <div className="flex-1 flex items-center justify-between min-w-0">
                    <span className="truncate">{item.label}</span>
                    {item.badge && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full bg-rose-500/15 text-rose-500 border border-rose-500/30">
                        {item.badge}
                      </span>
                    )}
                  </div>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Footer: Telemetry & Sign Out */}
      <div className="p-3 border-t border-slate-200/80 dark:border-emerald-500/15 space-y-2">
        {!collapsed && (
          <div className="p-2 rounded-xl bg-slate-50 dark:bg-[#061A14]/70 border border-slate-200/80 dark:border-emerald-500/20 text-[11px] space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>AI Pipeline</span>
              </span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400 text-[10px]">
                Online (14ms)
              </span>
            </div>
            <div className="text-[10px] text-slate-400 truncate">
              Spatial Registry: Synchronized
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          title="Sign out of Veterinary Authority session"
          className={`w-full py-2.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 transition cursor-pointer flex items-center justify-center gap-2 ${
            collapsed ? 'px-2' : 'px-3'
          }`}
        >
          <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </aside>
  );
}
