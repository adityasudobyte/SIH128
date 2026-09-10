import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import VetNavigation from './components/VetNavigation';
import FarmerBottomNav from './components/FarmerBottomNav';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';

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
      <div className="min-h-[60vh] flex items-center justify-center text-slate-400 font-mono text-sm">
        <span className="animate-spin text-2xl mr-2">⏳</span> Verifying secure session...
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
  }, [darkMode]);

  const isFarmerRoute = ['/report', '/report-result', '/my-reports', '/my-herd'].some(p => location.pathname.startsWith(p));
  const isVetRoute = ['/dashboard', '/map', '/cases', '/outbreaks', '/herds'].some(p => location.pathname.startsWith(p));
  const isLandingOrLogin = location.pathname === '/' || location.pathname === '/login';

  return (
    <div className={`${darkMode ? 'pashu-dark-theme' : 'pashu-light-theme'} h-screen w-screen overflow-hidden flex bg-[#0B1120] text-slate-100 relative selection:bg-emerald-500/30 selection:text-emerald-300 antialiased`}>
      
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
        {isFarmerRoute ? (
          <>
            <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-gradient-to-b from-emerald-500/10 via-amber-500/5 to-transparent blur-3xl rounded-full transition-all duration-700" />
            <div className="absolute top-1/3 -right-40 w-96 h-96 bg-emerald-600/5 blur-3xl rounded-full" />
            <div className="absolute bottom-10 -left-40 w-96 h-96 bg-amber-500/5 blur-3xl rounded-full" />
          </>
        ) : (
          <>
            <div className="absolute -top-40 left-1/3 -translate-x-1/2 w-[850px] h-[600px] bg-gradient-to-br from-cyan-500/20 via-blue-600/15 to-transparent blur-3xl rounded-full transition-all duration-700" />
            <div className="absolute top-1/4 -right-20 w-[550px] h-[550px] bg-gradient-to-bl from-rose-500/15 via-indigo-600/15 to-transparent blur-3xl rounded-full" />
            <div className="absolute top-[60%] -left-20 w-[600px] h-[600px] bg-gradient-to-tr from-emerald-500/15 via-teal-600/12 to-transparent blur-3xl rounded-full" />
            <div className="absolute bottom-10 right-1/4 w-[600px] h-[500px] bg-gradient-to-tl from-indigo-600/18 via-purple-600/12 to-transparent blur-3xl rounded-full" />
          </>
        )}
        
        <div 
          className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)`,
            backgroundSize: '32px 32px'
          }}
        />
      </div>

      {isVetRoute && <VetNavigation layout="sidebar" />}

      <div id="app-main-scroller" className={`${isVetRoute ? 'ml-64 ' : ''}flex-1 h-full overflow-y-auto bg-transparent min-w-0 flex flex-col relative z-10`}>
        
        <div className="relative z-40 shrink-0">
          <Navbar darkMode={darkMode} onToggleTheme={() => setDarkMode((value) => !value)} />
          
          {location.pathname === '/login' && (
            <div className="bg-amber-950/70 border-b border-amber-500/30 px-3 py-1 text-center text-[11px] font-mono text-amber-200/90 flex items-center justify-center gap-2">
              <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
              <span>DEMO MODE — Simulated OTP Bypass (Code: 123456) | Database-Backed PostgreSQL Identity</span>
            </div>
          )}
        </div>

        {isVetRoute && (
          <div className="md:hidden shrink-0">
            <VetNavigation layout="top" />
          </div>
        )}

        <div className="flex-1 min-w-0">
          <Routes>
          
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />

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
        </div>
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
