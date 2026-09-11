import { NavLink } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';

export default function FarmerTabs() {
  const { lang, changeLanguage, t } = useLanguage();

  const links = [
    { to: "/report", label: t('navReport'), icon: "🚨" },
    { to: "/my-reports", label: t('navMyReports'), icon: "📋" },
    { to: "/my-herd", label: t('navMyHerd'), icon: "🐄" }
  ];

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-6">
      <div className="bg-white/95 dark:bg-[#0B251D]/95 backdrop-blur-xl p-1.5 rounded-2xl flex items-center gap-1.5 border border-slate-200 dark:border-emerald-500/25 shadow-lg shadow-black/10 dark:shadow-black/40 w-full sm:w-auto justify-center">
        {links.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) =>
              `flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 ${
                isActive
                  ? "bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-950/60 border border-emerald-400/30"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#0B251D]"
              }`
            }
          >
            <span className="text-base">{tab.icon}</span>
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </div>

      {/* Multilingual Selector for Rural Farmers (Marathi, Hindi, English) */}
      <div className="flex items-center gap-1 bg-white dark:bg-[#0B251D] p-1 rounded-2xl border border-slate-200 dark:border-emerald-500/25 shadow-md shrink-0 self-center sm:self-auto">
        {[
          { code: 'mr', label: 'मराठी' },
          { code: 'hi', label: 'हिंदी' },
          { code: 'en', label: 'English' }
        ].map((l) => (
          <button
            key={l.code}
            type="button"
            onClick={() => changeLanguage(l.code)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
              lang === l.code
                ? "bg-emerald-600 text-white shadow-xs"
                : "text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-50 dark:hover:bg-emerald-950/30"
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>
    </div>
  );
}
