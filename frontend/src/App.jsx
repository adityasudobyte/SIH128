import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import VetSidebar from './components/VetSidebar';
import FarmerBottomNav from './components/FarmerBottomNav';
import Footer from './components/Footer';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import ContactPage from './pages/ContactPage';
import TermsPage from './pages/TermsPage';
import PrivacyPage from './pages/PrivacyPage';

import ReportForm from './pages/farmer/ReportForm';
import ReportResult from './pages/farmer/ReportResult';
import MyReports from './pages/farmer/MyReports';
import MyHerd from './pages/farmer/MyHerd';

import Dashboard from './pages/vet/Dashboard';
import MapView from './pages/vet/MapView';
import CaseTable from './pages/vet/CaseTable';
import CaseDetail from './pages/vet/CaseDetail';
import OutbreakAlerts from './pages/vet/OutbreakAlerts';
import HerdLookup from './pages/vet/HerdLookup';

import { useAuth } from './context/AuthContext';

function ProtectedRoute({ children, requiredRole }) {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-6 animate-fadeIn">
        <div className="skeleton-shimmer h-20 w-full" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="skeleton-shimmer h-28 w-full" />
          <div className="skeleton-shimmer h-28 w-full" />
          <div className="skeleton-shimmer h-28 w-full" />
          <div className="skeleton-shimmer h-28 w-full" />
        </div>
        <div className="skeleton-shimmer h-64 w-full" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={`/login?redirect=${encodeURIComponent(location.pathname)}`} replace />;
  }

  if (requiredRole && user?.role !== requiredRole && user?.role !== 'admin') {
    return <Navigate to={user?.role === 'farmer' ? '/report' : '/dashboard'} replace />;
  }

  return children;
}

function AppLayout() {
  const location = useLocation();
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('pashu-theme') === 'dark';
  });

  useEffect(() => {
    window.localStorage.setItem('pashu-theme', darkMode ? 'dark' : 'light');
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (darkMode) {
        root.classList.add('dark', 'pashu-dark-theme');
        root.classList.remove('light', 'pashu-light-theme');
      } else {
        root.classList.add('light', 'pashu-light-theme');
        root.classList.remove('dark', 'pashu-dark-theme');
      }
    }
  }, [darkMode]);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('vet_sidebar_collapsed') === 'true';
  });

  const handleToggleSidebar = () => {
    setSidebarCollapsed(prev => {
      const nextVal = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('vet_sidebar_collapsed', String(nextVal));
      }
      return nextVal;
    });
  };

  const { user, isAuthenticated } = useAuth();
  const isFarmerRoute = ['/report', '/report-result', '/my-reports', '/my-herd'].some(p => location.pathname.startsWith(p));
  const isVetRoute = ['/dashboard', '/map', '/cases', '/outbreaks', '/herds'].some(p => location.pathname.startsWith(p));
  const isLandingOrLogin = location.pathname === '/' || location.pathname === '/login';
  const isMapRoute = location.pathname === '/map';
  const showVetSidebar = isAuthenticated && user?.role === 'vet' && isVetRoute;

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#EDF8F2] dark:bg-[#061A14] text-slate-900 dark:text-slate-100 relative antialiased transition-colors duration-200">
      
      {/* Background ambient lighting */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        <div className="absolute -top-40 left-1/3 -translate-x-1/2 w-[850px] h-[600px] bg-gradient-to-br from-emerald-500/10 via-teal-600/5 to-transparent blur-3xl rounded-full" />
        <div className="absolute bottom-10 right-1/4 w-[600px] h-[500px] bg-gradient-to-tl from-emerald-600/10 via-green-600/5 to-transparent blur-3xl rounded-full" />
      </div>

      {/* Vet Left Sidebar */}
      {showVetSidebar && (
        <VetSidebar
          collapsed={sidebarCollapsed}
          onToggle={handleToggleSidebar}
        />
      )}

      {/* Main Scrollable Viewport */}
      <div
        id="app-main-scroller"
        className={`flex-1 min-w-0 h-full overflow-y-auto flex flex-col relative z-10 ${
          isFarmerRoute ? 'bg-[#FAF7F0] text-slate-900' : 'bg-transparent'
        }`}
      >
        <div className="relative z-40 shrink-0">
          {!isFarmerRoute && (
            <Navbar darkMode={darkMode} onToggleTheme={() => setDarkMode((value) => !value)} />
          )}
          
          {location.pathname === '/login' && (
            <div className="bg-amber-950/70 border-b border-amber-500/30 px-3 py-1 text-center text-[11px] font-mono text-amber-200/90 flex items-center justify-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span>OFFICIAL SURVEILLANCE LOGIN — PostgreSQL-Backed Veterinary Authority Identity</span>
            </div>
          )}
        </div>


        <main className="flex-1 min-w-0">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />

            <Route 
              path="/report" 
              element={
                <ProtectedRoute requiredRole="farmer">
                  <ReportForm />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/report-result" 
              element={
                <ProtectedRoute requiredRole="farmer">
                  <ReportResult />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/my-reports" 
              element={
                <ProtectedRoute requiredRole="farmer">
                  <MyReports />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/my-herd" 
              element={
                <ProtectedRoute requiredRole="farmer">
                  <MyHerd />
                </ProtectedRoute>
              } 
            />

            <Route 
              path="/dashboard" 
              element={
                <ProtectedRoute requiredRole="vet">
                  <Dashboard />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/map" 
              element={
                <ProtectedRoute requiredRole="vet">
                  <MapView />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/cases" 
              element={
                <ProtectedRoute requiredRole="vet">
                  <CaseTable />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/cases/:id" 
              element={
                <ProtectedRoute requiredRole="vet">
                  <CaseDetail />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/outbreaks" 
              element={
                <ProtectedRoute requiredRole="vet">
                  <OutbreakAlerts />
                </ProtectedRoute>
              } 
            />
            <Route 
              path="/herds" 
              element={
                <ProtectedRoute requiredRole="vet">
                  <HerdLookup />
                </ProtectedRoute>
              } 
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        {/* Global Government Footer (Rendered on all pages except full-bleed Map and Farmer Mobile) */}
        {!isMapRoute && !isFarmerRoute && <Footer />}
      </div>

      {isFarmerRoute && !isLandingOrLogin && <FarmerBottomNav />}
    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppLayout />
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
