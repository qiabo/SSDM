import React from 'react';
import { useApp } from '../context/AppContext';
import { ActivePage } from '../types';
import {
  Users,
  Tag,
  PenSquare,
  SearchCheck,
  AlertCircle,
  Calendar,
  School,
  ShieldCheck,
  UserCheck,
  KeyRound,
  LogOut,
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const {
    activePage,
    setActivePage,
    t,
    students,
    penaltyTypes,
    studentsOnWarningCount,
    todayTotalRecordsCount,
    currentUserRole,
    setIsChangePasswordOpen,
    logout,
    language,
  } = useApp();

  const allNavItems: Array<{
    id: ActivePage;
    label: string;
    description: string;
    icon: React.ElementType;
    badge?: string | number | null;
    badgeColor?: string;
    adminOnly?: boolean;
  }> = [
    {
      id: 'namelist',
      label: t.navNamelist,
      description: t.navNamelistDesc,
      icon: Users,
      badge: students.length,
      badgeColor: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
      adminOnly: true,
    },
    {
      id: 'types',
      label: t.navTypes,
      description: t.navTypesDesc,
      icon: Tag,
      badge: penaltyTypes.length,
      badgeColor: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
      adminOnly: true,
    },
    {
      id: 'record',
      label: t.navRecord,
      description: t.navRecordDesc,
      icon: PenSquare,
      badge: todayTotalRecordsCount > 0 ? `+${todayTotalRecordsCount}` : null,
      badgeColor: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
      adminOnly: false,
    },
    {
      id: 'report',
      label: t.navReport,
      description: t.navReportDesc,
      icon: SearchCheck,
      badge: studentsOnWarningCount > 0 ? `${studentsOnWarningCount} ⚠️` : null,
      badgeColor: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
      adminOnly: true,
    },
  ];

  // In prefect mode, only 'record' page is allowed
  const navItems = currentUserRole === 'prefect'
    ? allNavItems.filter((item) => !item.adminOnly)
    : allNavItems;

  return (
    <aside
      id="app-sidebar"
      className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/60 lg:min-h-[calc(100vh-4.5rem)] flex flex-col justify-between p-4"
    >
      <div className="space-y-5">
        {/* Active Role Card */}
        <div
          id="sidebar-active-role-card"
          className={`p-3.5 rounded-xl border transition-all ${
            currentUserRole === 'admin'
              ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-200/80 dark:border-blue-900/50'
              : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200/80 dark:border-emerald-900/50'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`p-2 rounded-lg shrink-0 ${
                  currentUserRole === 'admin'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-emerald-600 text-white shadow-xs'
                }`}
              >
                {currentUserRole === 'admin' ? (
                  <UserCheck className="w-4 h-4" />
                ) : (
                  <ShieldCheck className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  {language === 'bm' ? 'Peranan Semasa' : 'Current Mode'}
                </span>
                <h4 className="text-xs font-black truncate text-slate-900 dark:text-slate-100">
                  {currentUserRole === 'admin' ? t.roleAdmin : t.rolePrefect}
                </h4>
              </div>
            </div>

            {currentUserRole === 'admin' && (
              <button
                type="button"
                onClick={() => setIsChangePasswordOpen(true)}
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-white dark:hover:bg-slate-800 transition-colors cursor-pointer border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
                title={t.btnChangePassword}
              >
                <KeyRound className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation list */}
        <div>
          <div className="px-3 mb-2 flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            <span>{language === 'bm' ? 'Modul Disiplin' : 'Discipline Modules'}</span>
            <span className="text-[10px] font-normal lowercase">
              {currentUserRole === 'prefect' ? '1 modul (khusus)' : '4 modul'}
            </span>
          </div>

          <nav className="grid grid-cols-1 gap-1.5" aria-label="Main Navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;

              return (
                <button
                  key={item.id}
                  id={`nav-item-${item.id}`}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`w-full text-left px-3.5 py-3 rounded-xl transition-all flex items-start gap-3 cursor-pointer group relative ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20 dark:bg-blue-600'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div
                    className={`mt-0.5 p-2 rounded-lg shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-sm truncate">{item.label}</span>
                      {item.badge !== undefined && item.badge !== null && (
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : item.badgeColor
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-xs mt-0.5 line-clamp-1 ${
                        isActive ? 'text-blue-100' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {item.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Warning Indicator Card if any students reach 3+ offences (Admin Only) */}
        {currentUserRole === 'admin' && studentsOnWarningCount > 0 && (
          <div
            onClick={() => setActivePage('report')}
            className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 cursor-pointer hover:border-amber-300 transition-colors"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  {studentsOnWarningCount} Pelajar Melebihi Had Amaran
                </h4>
                <p className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5 leading-tight">
                  Telah mencapai 3+ kesalahan bulan ini. Buka Semak Kesalahan untuk log tindakan.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* School Footer Information & Logout */}
      <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-800/60 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>{t.btnLogout}</span>
        </button>

        <div className="flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500 px-1">
          <span className="flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            2026
          </span>
          <span className="flex items-center gap-1">
            <School className="w-3 h-3" />
            SMJK Sin Min
          </span>
        </div>
      </div>
    </aside>
  );
};

