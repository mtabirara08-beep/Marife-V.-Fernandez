import React from 'react';
import { UserProfile } from '../types';
import { ROLE_CLASSIFICATIONS } from '../data/mockData';
import { PWAInstallButton } from './PWAInstallButton';

interface NavbarProps {
  isOnline: boolean;
  onToggleOnline: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  userProfile: UserProfile;
  onLogout: () => void;
  onOpenSensorModal: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  isOnline,
  onToggleOnline,
  darkMode,
  onToggleDarkMode,
  userProfile,
  onLogout,
  onOpenSensorModal,
}) => {
  const roleInfo = ROLE_CLASSIFICATIONS[userProfile.role];
  const isStaff = userProfile.role !== 'resident';

  return (
    <header className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-2 sm:gap-4 px-3 sm:px-5 py-2.5 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      {/* Brand Wordmark + Exclusive Role Badge */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg bg-sky-600 text-white font-bold text-sm shadow-sm shrink-0">
          LN
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-sm sm:text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight truncate">
              LigtasNet <span className="text-xs font-normal text-sky-600 dark:text-sky-400">Sto. Niño</span>
            </h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300 border border-sky-200 dark:border-sky-800 whitespace-nowrap">
              {roleInfo.accountLabel} Only
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block">
            {roleInfo.dashboardTitle} · Virac, Catanduanes
          </p>
        </div>
      </div>

      {/* Actions, User Info & Toggles */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Hardware Sensor Modal Trigger (Staff / Admin Only) */}
        {isStaff && (
          <button
            onClick={onOpenSensorModal}
            className="hidden md:flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 text-xs font-medium hover:bg-sky-100 transition"
            title="Configure physical IoT sensor simulation"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            Sensor Config
          </button>
        )}

        {/* Offline Toggle Simulation */}
        <button
          onClick={onToggleOnline}
          title="Toggle online/offline state for PWA queue testing"
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition ${
            isOnline
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 animate-pulse'
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline Queue'}</span>
        </button>

        {/* Dark Mode Toggle */}
        <button
          onClick={onToggleDarkMode}
          className="p-1.5 sm:p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          aria-label="Toggle theme"
          title="Toggle Light / Dark Mode"
        >
          {darkMode ? (
            <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 3v1m0 16v1m9-9h-1M4 12H3m3.343-5.657l-.707-.707m12.728 12.728l-.707-.707M6.343 17.657l-.707.707M17.657 6.343l-.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z" />
            </svg>
          ) : (
            <svg className="w-4 h-4 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
            </svg>
          )}
        </button>

        {/* Authenticated Google Profile */}
        <div className="flex items-center gap-2 pl-1 border-l border-slate-200 dark:border-slate-700">
          {userProfile.photoURL ? (
            <img
              src={userProfile.photoURL}
              alt={userProfile.name}
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-full border border-slate-300 dark:border-slate-600 object-cover"
            />
          ) : (
            <div className="h-7 w-7 rounded-full bg-sky-600 text-white text-xs font-bold flex items-center justify-center">
              {userProfile.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="hidden lg:block text-right leading-tight">
            <div className="text-xs font-bold text-slate-900 dark:text-white max-w-[140px] truncate">
              {userProfile.name}
            </div>
            <div className="text-[10px] text-sky-600 dark:text-sky-400">
              {userProfile.purok || roleInfo.accountLabel}
            </div>
          </div>
          <button
            onClick={onLogout}
            className="px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-semibold hover:bg-rose-100 transition"
            title="Sign out of your Google session"
          >
            Log Out
          </button>
        </div>

        <PWAInstallButton />
      </div>
    </header>
  );
};
