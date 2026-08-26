import React from 'react';
import { useApp } from '../context/AppContext';
import {
  ShieldAlert,
  Sun,
  Moon,
  Globe,
  PlusCircle,
  Users,
  AlertTriangle,
  BookOpen,
  CloudOff,
  RefreshCw,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const {
    language,
    toggleLanguage,
    theme,
    toggleTheme,
    t,
    students,
    todayTotalRecordsCount,
    studentsOnWarningCount,
    setActivePage,
    cloudStatus,
    currentUserRole,
    setIsChangePasswordOpen,
    logout,
  } = useApp();

  return (
    <header
      id="app-main-navbar"
      className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 transition-colors shadow-xs"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-18">
          {/* Brand & Platform Context */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 dark:bg-blue-500 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  {t.systemTitle}
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  2026 Registry
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px] sm:max-w-md">
                {t.hubName}
              </p>
            </div>
          </div>

          {/* Cloud Live Sync & Stats Bar */}
          <div className="hidden lg:flex items-center gap-3 text-xs">
            {/* Live Real-Time Cloud Sync Indicator */}
            <div
              id="cloud-sync-status-indicator"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
                cloudStatus.isSyncing
                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                  : cloudStatus.isConnected
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
              }`}
              title={
                language === 'bm'
                  ? 'Data diselaraskan secara langsung ke Firestore untuk semua pengguna yang membuka pautan ini.'
                  : 'Data is synchronized live in Firebase Firestore for everyone opening this link.'
              }
            >
              {cloudStatus.isSyncing ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 animate-spin" />
                  <span className="font-medium">
                    {language === 'bm' ? 'Menyelaras...' : 'Syncing...'}
                  </span>
                </>
              ) : cloudStatus.isConnected ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span className="font-semibold">
                    {language === 'bm' ? 'Awan Diselaraskan (Semua Peranti)' : 'Cloud Synced (All Users)'}
                  </span>
                </>
              ) : (
                <>
                  <CloudOff className="w-3.5 h-3.5 text-rose-500" />
                  <span className="font-medium">
                    {language === 'bm' ? 'Luar Talian' : 'Offline Mode'}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60">
              <Users className="w-3.5 h-3.5 text-blue-500" />
              <span>{t.statTotalStudents}:</span>
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {students.length}
              </strong>
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700/60">
              <BookOpen className="w-3.5 h-3.5 text-emerald-500" />
              <span>{t.statTodayRecords}:</span>
              <strong className="font-semibold text-slate-900 dark:text-slate-100">
                {todayTotalRecordsCount}
              </strong>
            </div>

            {studentsOnWarningCount > 0 && (
              <button
                type="button"
                onClick={() => setActivePage('report')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 hover:bg-amber-100 transition-colors cursor-pointer"
                title="Klik untuk semak murid yang melebihi 3 amaran bulan ini"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 animate-pulse" />
                <span>{t.statMonthAlerts}:</span>
                <span className="px-1.5 py-0.2 rounded-full bg-amber-200 dark:bg-amber-800 text-amber-900 dark:text-amber-100 font-bold">
                  {studentsOnWarningCount}
                </span>
              </button>
            )}
          </div>

          {/* Action Buttons & Fixed Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Active User Role Badge */}
            {currentUserRole && (
              <div
                id="navbar-user-role-badge"
                className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                  currentUserRole === 'admin'
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                    : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                }`}
              >
                {currentUserRole === 'admin' ? (
                  <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                ) : (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                )}
                <span>{currentUserRole === 'admin' ? t.roleAdmin : t.rolePrefect}</span>
              </div>
            )}

            {/* Quick Log Shortcut (for admin) */}
            {currentUserRole === 'admin' && (
              <button
                id="btn-quick-log"
                type="button"
                onClick={() => setActivePage('record')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition-all shadow-xs cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>{t.quickLog}</span>
              </button>
            )}

            {/* Change Password Button (Admin Only) */}
            {currentUserRole === 'admin' && (
              <button
                id="btn-navbar-change-password"
                type="button"
                onClick={() => setIsChangePasswordOpen(true)}
                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition-colors cursor-pointer"
                title={t.btnChangePassword}
                aria-label={t.btnChangePassword}
              >
                <KeyRound className="w-4 h-4" />
              </button>
            )}

            {/* Dark / Light Mode Toggle */}
            <button
              id="btn-theme-toggle"
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={theme === 'dark' ? t.lightMode : t.darkMode}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-600" />
              )}
            </button>

            {/* Fixed Language Toggle Button: "EN" or "BM" */}
            <button
              id="btn-lang-toggle"
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-all cursor-pointer shadow-xs"
              title={language === 'bm' ? 'Tukar ke Bahasa Inggeris (EN)' : 'Switch to Bahasa Malaysia (BM)'}
              aria-label="Switch Language"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="tracking-wide">
                {language === 'bm' ? 'EN' : 'BM'}
              </span>
            </button>

            {/* Log Out / Switch Mode Button */}
            <button
              id="btn-navbar-logout"
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800/80 transition-all cursor-pointer"
              title={t.btnLogout}
            >
              <LogOut className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span className="hidden sm:inline">{t.btnLogout}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
