import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';

export default function Navbar({ darkMode = false, onToggleTheme = () => {} }) {
  const { lang, changeLanguage, t } = useLanguage();
  const { user, isAuthenticated, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const isVetRoute = ['/dashboard', '/map', '/cases', '/outbreaks', '/herds'].some(p => location.pathname.startsWith(p));
  const isLanding = location.pathname === '/';

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-17">
          
          <Link
            to="/"
            className="flex items-center gap-3 group focus:outline-none select-none"
          >
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl bg-blue-600 text-white shadow-xs">
              {isVetRoute ? "🩺" : "🛡️"}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base sm:text-lg tracking-tight leading-none text-blue-600 dark:text-blue-400">
                  {t('appTitle')}
                </span>
                {!isLanding && (
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                    {isVetRoute ? "Vet Command" : "Farmer Portal"}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium hidden sm:block truncate mt-0.5">
                {t('appSubtitle')}
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="font-medium text-slate-500 dark:text-slate-400">PostGIS Mesh:</span>
              <span className="text-blue-600 dark:text-blue-400 font-semibold">Online</span>
            </div>

            <a
              href="tel:1962"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 transition"
              title="Toll-Free 24x7 Emergency Veterinary Helpline"
            >
              <span>📞</span>
              <span className="hidden xs:inline font-bold">1962</span>
              <span className="hidden md:inline font-normal text-red-600 dark:text-red-400">(पशु संजीवनी)</span>
            </a>

            <div className="relative flex items-center">
              <select
                aria-label="Select Language"
                value={lang}
                onChange={(e) => changeLanguage(e.target.value)}
                className="text-xs font-semibold py-1.5 sm:py-2 pl-3 pr-7 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 hover:border-slate-300 dark:hover:border-slate-600 transition cursor-pointer appearance-none"
              >
                <option value="mr">मराठी (MR)</option>
                <option value="en">English (EN)</option>
                <option value="hi">हिंदी (HI)</option>
              </select>
              <span className="absolute right-2.5 pointer-events-none text-[10px] text-slate-500 dark:text-slate-400">▼</span>
            </div>

            <button
              onClick={onToggleTheme}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="theme-toggle px-3 py-1.5 text-xs font-semibold rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition flex items-center gap-1.5 cursor-pointer"
            >
              <span>{darkMode ? '☀️' : '🌙'}</span>
              <span className="hidden sm:inline">{darkMode ? 'Light' : 'Dark'}</span>
            </button>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 rounded-full border border-slate-200 dark:border-slate-700 text-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span className="text-slate-800 dark:text-slate-200 font-semibold max-w-[120px] truncate">{user?.name || (user?.role === 'vet' ? 'Dr. Vet' : 'Farmer')}</span>
                  {user?.district && (
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">({user.district})</span>
                  )}
                </div>

                <button
                  onClick={handleLogout}
                  title="Logout"
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-700 dark:hover:text-red-400 border border-slate-200 dark:border-slate-700 hover:border-red-200 dark:hover:border-red-900 rounded-full text-xs font-semibold transition cursor-pointer text-slate-700 dark:text-slate-300"
                >
                  🚪 <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="px-4 py-1.5 sm:py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs sm:text-sm font-semibold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span>🔐</span>
                <span>Sign In</span>
              </Link>
            )}

          </div>
        </div>
      </div>
    </header>
  );
}
