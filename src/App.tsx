import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { LoginPortal } from './components/LoginPortal';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { NamelistPage } from './components/pages/NamelistPage';
import { PenaltyTypesPage } from './components/pages/PenaltyTypesPage';
import { RecordPenaltyPage } from './components/pages/RecordPenaltyPage';
import { SearchReportPage } from './components/pages/SearchReportPage';

const AppContent: React.FC = () => {
  const { activePage, currentUserRole } = useApp();

  // If user has not authenticated yet, present the password-protected Login Portal
  if (!currentUserRole) {
    return <LoginPortal />;
  }

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors flex flex-col font-sans selection:bg-blue-500 selection:text-white">
      {/* Top Main Navigation Header */}
      <Navbar />

      {/* Main App Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto flex flex-col lg:flex-row">
        {/* Persistent Sidebar Navigation */}
        <Sidebar />

        {/* Dynamic Page Views */}
        <main
          id="main-content-area"
          className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0 max-w-full overflow-y-auto"
        >
          {activePage === 'namelist' && currentUserRole === 'admin' && <NamelistPage />}
          {activePage === 'types' && currentUserRole === 'admin' && <PenaltyTypesPage />}
          {activePage === 'record' && <RecordPenaltyPage />}
          {activePage === 'report' && currentUserRole === 'admin' && <SearchReportPage />}
        </main>
      </div>

      {/* Global Change Password Modal */}
      <ChangePasswordModal />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

