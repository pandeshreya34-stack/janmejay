import React from 'react';
import { CampusProvider, useCampus } from './context/CampusContext';
import { Navbar } from './components/Navbar';
import { ToastBanner } from './components/ToastBanner';
import { LandingPage } from './pages/LandingPage';
import { StudentDashboard } from './pages/StudentDashboard';
import { FacilityExplorer } from './pages/FacilityExplorer';
import { QueueSystemPage } from './pages/QueueSystemPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { AnalyticsPage } from './pages/AnalyticsPage';

function FlowCampusShell() {
  const { activePage, setActivePage, currentUser, switchRole } = useCampus();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />

      <div className="flex-1">
        {activePage === 'landing' && <LandingPage />}
        {activePage === 'dashboard' && <StudentDashboard />}
        {activePage === 'explorer' && <FacilityExplorer />}
        {activePage === 'queue' && <QueueSystemPage />}
        {activePage === 'analytics' && <AnalyticsPage />}
        {activePage === 'admin' && <AdminDashboard />}
      </div>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-display font-bold text-slate-900">
              FlowCampus
            </span>
            <span>Northbridge University · Simulated &amp; admin-reported occupancy</span>
          </div>

          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActivePage('dashboard')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Student Hub
            </button>
            <button
              type="button"
              onClick={() => setActivePage('analytics')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Predictions
            </button>
            <button
              type="button"
              onClick={() =>
                switchRole(currentUser.role === 'admin' ? 'student' : 'admin')
              }
              className="font-medium text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              Role: {currentUser.role === 'admin' ? 'Admin (Switch)' : 'Student (Switch)'}
            </button>
          </div>
        </div>
      </footer>

      <ToastBanner />
    </div>
  );
}

export default function App() {
  return (
    <CampusProvider>
      <FlowCampusShell />
    </CampusProvider>
  );
}
