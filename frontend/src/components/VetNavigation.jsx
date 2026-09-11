import { NavLink } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export default function VetNavigation({ layout = "top", collapsed = false, onToggle = () => {} }) {
  const { t } = useLanguage();

  const links = [
    { to: "/dashboard", label: "Dashboard", icon: "📊" },
    { to: "/map", label: "Geospatial Map", icon: "🗺️" },
    { to: "/cases", label: "Case Registry", icon: "📑" },
    { to: "/outbreaks", label: "Outbreak Alerts", icon: "⚠️", badge: "Live" },
    { to: "/herds", label: "Sentinel Herds", icon: "🔍" },
    { to: "/contact", label: "Grievance & Help", icon: "✉️" }
  ];

  if (layout === "sidebar") {
    return (
      <aside className={`h-full ${collapsed ? 'w-20 p-2.5' : 'w-64 p-4'} transition-all duration-200 ease-out shrink-0 relative z-30 bg-white dark:bg-[#061A14] border-r border-slate-200 dark:border-emerald-500/15 overflow-y-auto flex flex-col justify-between select-none shadow-sm`}>
        <div className="space-y-5">
          
          {/* Header & Toggle */}
          <div className={`pt-2 pb-2 border-b border-slate-200 dark:border-emerald-500/10 flex items-center ${collapsed ? 'justify-center' : 'justify-between px-1'}`}>
            {!collapsed && (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl flex items-center justify-center text-base bg-emerald-600 text-white shadow-md shadow-emerald-950/40 shrink-0">
                  🌿
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 truncate">
                    Field Command
                  </div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5 mt-0.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>Surveillance Ops</span>
                  </div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={onToggle}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-emerald-500/10 transition-all cursor-pointer flex items-center justify-center shrink-0"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              <svg className="w-5 h-5 transition-transform duration-200" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                {collapsed ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
                )}
              </svg>
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                title={collapsed ? link.label : undefined}
                className={({ isActive }) =>
                  `flex items-center ${collapsed ? 'justify-center px-2 py-3' : 'justify-between px-3.5 py-2.5'} rounded-xl text-xs font-semibold transition-all duration-150 group relative ${
                    isActive
                      ? "bg-emerald-600 text-white shadow-md shadow-emerald-950/30 border-l-3 border-emerald-300"
                      : "text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-emerald-500/10"
                  }`
                }
              >
                <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'}`}>
                  <span className="text-base group-hover:scale-110 transition-transform">{link.icon}</span>
                  {!collapsed && <span className="truncate">{link.label}</span>}
                </div>
                {link.badge && (
                  collapsed ? (
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                  ) : (
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/40 animate-pulse">
                      {link.badge}
                    </span>
                  )
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Footer Node */}
        <div className={`rounded-xl bg-slate-100 dark:bg-[#0B251D] text-xs border border-slate-200 dark:border-emerald-500/15 transition-all ${collapsed ? 'p-2.5 text-center' : 'p-3 space-y-1'}`}>
          {collapsed ? (
            <div className="flex flex-col items-center justify-center gap-1" title="Epizootic Spatial Mesh v2.8 Online">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between text-[11px] font-bold text-slate-800 dark:text-slate-200">
                <span>Surveillance Mesh</span>
                <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 text-[10px]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Live
                </span>
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                Epizootic Telemetry v2.8
              </div>
            </>
          )}
        </div>

      </aside>
    );
  }

  // Top Mobile Bar
  return (
    <nav className="flex items-center gap-1 overflow-x-auto p-2 bg-white dark:bg-[#061A14] border-b border-slate-200 dark:border-emerald-500/15">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className={({ isActive }) =>
            `flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
              isActive
                ? "bg-emerald-600 text-white"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-emerald-500/10"
            }`
          }
        >
          <span>{link.icon}</span>
          <span>{link.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
