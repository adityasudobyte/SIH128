import { NavLink } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export default function VetNavigation({ layout = "top" }) {
  const { t } = useLanguage();

  const links = [
    { to: "/dashboard", label: t('navDashboard'), icon: "📊" },
    { to: "/map", label: t('navMap'), icon: "🗺️" },
    { to: "/cases", label: t('navCases'), icon: "📑" },
    { to: "/outbreaks", label: t('navOutbreaks'), icon: "⚠️", badge: "Live" },
    { to: "/herds", label: t('navHerds'), icon: "🔍" }
  ];

  if (layout === "sidebar") {
    return (
      <aside className="h-full w-64 shrink-0 fixed left-0 top-0 z-40 bg-[#151E32] border-r border-slate-800 overflow-y-auto flex flex-col justify-between p-4 select-none">
        <div className="space-y-6">
          <div className="px-3 pt-3 pb-2 border-b border-white/5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center text-base bg-blue-600 text-white shadow-md shadow-blue-950/40 shrink-0">
                🩺
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-blue-400">
                  Command Module
                </div>
                <div className="text-xs font-black text-white truncate flex items-center gap-1.5 mt-0.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span>Surveillance Ops</span>
                </div>
              </div>
            </div>
          </div>

          <nav className="space-y-1.5">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3.5 py-3 rounded-2xl text-xs font-bold transition-all duration-200 group ${
                    isActive
                      ? "bg-blue-600 text-white shadow-lg shadow-blue-950/40"
                      : "text-slate-400 hover:text-white hover:bg-[#0B1120]/60"
                  }`
                }
              >
                <div className="flex items-center gap-3">
                  <span className="text-base group-hover:scale-110 transition-transform">{link.icon}</span>
                  <span>{link.label}</span>
                </div>
                {link.badge && (
                  <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-rose-950 text-rose-300 border border-rose-700/80 animate-pulse">
                    {link.badge}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#0B1120]/70 text-xs space-y-1.5 border border-slate-800/60">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
            <span>Terminal Node</span>
            <span className="text-emerald-400 flex items-center gap-1 text-[10px]">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Online
            </span>
          </div>
          <div className="text-[10px] text-slate-500 font-mono">
            Spatial Mesh v2.6.4
          </div>
        </div>
      </aside>
    );
  }

  return (
    <div className="bg-[#0B101D]/90 backdrop-blur-xl border-b border-slate-800/90 text-slate-300 shadow-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <nav className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto py-2.5 no-scrollbar">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 whitespace-nowrap ${
                  isActive
                    ? "bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-950/50 border border-cyan-400/40"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border border-transparent"
                }`
              }
            >
              <span>{link.icon}</span>
              <span>{link.label}</span>
              {link.badge && (
                <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded-full bg-rose-950 text-rose-300 border border-rose-700/80 animate-pulse">
                  {link.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
