import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

export default function DemoDrawer({ isOpen, onClose }) {
  const { user, demoLogin } = useAuth();
  const navigate = useNavigate();
  const [profiles, setProfiles] = useState({ vets: [], farmers: [], districts: [] });
  const [loading, setLoading] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [activeTab, setActiveTab] = useState('vet'); // 'vet' | 'farmer'

  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      api.getDemoProfiles()
        .then(data => {
          if (data) {
            setProfiles({
              vets: data.vets || [],
              farmers: data.farmers || [],
              districts: data.districts || []
            });
          }
        })
        .catch(err => console.error("Failed to load demo profiles:", err))
        .finally(() => setLoading(false));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSwitch = async (role, district, phone) => {
    setSwitching(true);
    try {
      await demoLogin(role, district, phone);
      onClose();
      if (role === 'vet') {
        navigate('/dashboard');
      } else {
        navigate('/report');
      }
    } catch (err) {
      console.error("Demo switch failed:", err);
      alert("Failed to switch demo jurisdiction: " + err.message);
    } finally {
      setSwitching(false);
    }
  };

  const list = activeTab === 'vet' ? profiles.vets : profiles.farmers;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-fadeIn">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-[#061A14] border-l border-slate-200 dark:border-emerald-500/20 shadow-2xl flex flex-col justify-between">
          
          {/* Header */}
          <div className="p-5 border-b border-slate-200 dark:border-emerald-500/15 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-black text-base">
                ⚡
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  Sandbox Demo Switcher
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Instant 1-click role & district switching
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-emerald-500/10 text-slate-500 flex items-center justify-center text-sm font-bold transition cursor-pointer"
            >
              ✕
            </button>
          </div>

          {/* Current Active Context Badge */}
          {user && (
            <div className="px-5 py-3 bg-emerald-50 dark:bg-emerald-950/40 border-b border-emerald-200/60 dark:border-emerald-500/15 flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-emerald-400 block">
                  Active Session
                </span>
                <span className="font-extrabold text-slate-900 dark:text-white">
                  {user.name}
                </span>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white font-mono text-[10px] font-bold uppercase shadow-xs">
                {user.role} • {user.district || 'All'}
              </span>
            </div>
          )}

          {/* Role Tabs */}
          <div className="px-5 pt-4">
            <div className="flex bg-slate-100 dark:bg-[#0B251D] p-1 rounded-xl border border-slate-200 dark:border-emerald-500/20">
              <button
                type="button"
                onClick={() => setActiveTab('vet')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'vet'
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-emerald-600"
                }`}
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                </svg>
                <span>Veterinary Officers ({profiles.vets.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('farmer')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  activeTab === 'farmer'
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-400 hover:text-emerald-600"
                }`}
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                </svg>
                <span>Livestock Farmers ({profiles.farmers.length})</span>
              </button>
            </div>
          </div>

          {/* District Profiles List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="skeleton-shimmer h-20 rounded-2xl w-full" />
                ))}
              </div>
            ) : list.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                No sandbox profiles found.
              </div>
            ) : (
              list.map(p => {
                const isCurrent = user?.phone === p.phone;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={switching || isCurrent}
                    onClick={() => handleSwitch(p.role, p.district, p.phone)}
                    className={`w-full p-4 rounded-2xl border text-left transition-all flex flex-col gap-1.5 cursor-pointer relative group ${
                      isCurrent
                        ? "bg-emerald-500/10 border-emerald-500/40 cursor-default"
                        : "bg-slate-50 dark:bg-[#0B251D]/60 hover:bg-white dark:hover:bg-[#0B251D] border-slate-200 dark:border-emerald-500/20 hover:border-emerald-500/40 shadow-xs"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs text-slate-900 dark:text-white group-hover:text-emerald-500 transition-colors">
                          {p.name}
                        </span>
                        {isCurrent && (
                          <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                            Current
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400">
                        {p.district}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span>Block / Sector: <strong>{p.block || 'Central'}</strong></span>
                      <span className="font-mono">{p.phone}</span>
                    </div>

                    <div className="text-[10px] text-slate-400 truncate">
                      {p.email}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Footer Security Notice */}
          <div className="p-4 border-t border-slate-200 dark:border-emerald-500/15 bg-slate-50 dark:bg-[#061A14] text-[10px] text-slate-500 dark:text-slate-400 text-center space-y-1">
            <p className="flex items-center justify-center gap-1">
              <span>🔒</span>
              <strong>Security Protocol Enforced:</strong> Pre-provisioned official accounts are isolated from sandbox switching.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}
