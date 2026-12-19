import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import AppShell from './components/layout/AppShell';
import Login from './pages/Login';
import FleetDashboard from './pages/FleetDashboard';
import AircraftDetail from './pages/AircraftDetail';
import FlightLogs from './pages/FlightLogs';
import WorkOrdersList from './pages/WorkOrdersList';
import TechnicianWorkspace from './pages/TechnicianWorkspace';
import WorkOrderDetail from './pages/WorkOrderDetail';
import QaQueue from './pages/QaQueue';
import MaintenanceSchedule from './pages/MaintenanceSchedule';
<<<<<<< HEAD
import CommandCenter from './pages/CommandCenter';
=======
import TechnicianWorkload from './pages/TechnicianWorkload';
import OperationsOverview from './pages/OperationsOverview';
>>>>>>> origin/main

function RoleHomeRedirect() {
  const { user, logout } = useAuth();
  const role = String(user?.role || '').trim().toUpperCase();

  if (role === 'ADMIN' || role === 'MANAGER') return <Navigate to="/dashboard" replace />;
  if (role === 'TECHNICIAN') return <Navigate to="/my-tasks" replace />;
  if (role === 'QA_OFFICER') return <Navigate to="/qa-queue" replace />;

  return (
    <div className="bg-surface-card border border-slate-800 rounded-lg p-6 max-w-md">
      <div className="flex items-center gap-2 text-rose-400 mb-2">
        <ShieldAlert className="w-5 h-5" strokeWidth={1.75} />
        <h2 className="text-base font-semibold text-slate-100">Unsupported Role</h2>
      </div>
      <p className="text-sm text-slate-400 mb-4">
        Role <span className="font-mono text-slate-200">{role || 'UNKNOWN'}</span> is not recognized by this console.
      </p>
      <button
        type="button"
        onClick={logout}
        className="px-3.5 py-2 text-xs font-medium bg-surface-elevated hover:bg-slate-800 border border-slate-700 rounded-md text-slate-200 cursor-pointer"
      >
        Sign Out
      </button>
    </div>
  );
}

function RoleGuard({ allowedRoles, children }) {
  const { user } = useAuth();
  const userRole = String(user?.role || '').trim().toUpperCase();
  const isValidArray = Array.isArray(allowedRoles) && allowedRoles.length > 0;
  const normalizedAllowed = isValidArray
    ? allowedRoles.map((r) => String(r).trim().toUpperCase())
    : [];

  if (!isValidArray || !normalizedAllowed.includes(userRole)) {
    return (
      <div className="bg-surface-card border border-slate-800 rounded-lg p-6 max-w-md">
        <div className="flex items-center gap-2 text-rose-400 mb-2">
          <ShieldAlert className="w-5 h-5" strokeWidth={1.75} />
          <h2 className="text-base font-semibold text-slate-100">Access Restricted</h2>
        </div>
        <p className="text-sm text-slate-400">
          Your role (<span className="font-mono text-slate-200">{userRole || 'UNKNOWN'}</span>) does not have permission to view this page.
        </p>
      </div>
    );
  }

  return children;
}



export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
               <Route
              path="/overview"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'MANAGER']}>
                  <OperationsOverview />
                </RoleGuard>
              }
            />

            <Route path="/" element={<RoleHomeRedirect />} />
                       <Route
              path="/command-center"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'MANAGER', 'TECHNICIAN', 'QA_OFFICER']}>
                  <CommandCenter />
                </RoleGuard>
              }
            />
            <Route
              path="/dashboard"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'MANAGER']}>
                  <FleetDashboard />
                </RoleGuard>
              }
            />
            <Route
              path="/aircraft/:tailNumber"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'MANAGER', 'TECHNICIAN', 'QA_OFFICER']}>
                  <AircraftDetail />
                </RoleGuard>
              }
            />
            <Route
              path="/flights"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'MANAGER']}>
                   <FlightLogs />
                </RoleGuard>
              }
            />
                        <Route
              path="/maintenance"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'MANAGER', 'TECHNICIAN', 'QA_OFFICER']}>
                  <MaintenanceSchedule />
                </RoleGuard>
              }
            />

              <Route
              path="/work-orders"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'MANAGER']}>
                  <WorkOrdersList />
                </RoleGuard>
              }
            />
            <Route
              path="/workload"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'MANAGER']}>
                  <TechnicianWorkload />
                </RoleGuard>
              }
            />
            <Route
              path="/work-orders/:id"
              element={
                <RoleGuard allowedRoles={['ADMIN', 'MANAGER', 'TECHNICIAN', 'QA_OFFICER']}>
                  <WorkOrderDetail />
                </RoleGuard>
              }
            />
           <Route
              path="/my-tasks"
              element={
                <RoleGuard allowedRoles={['TECHNICIAN', 'ADMIN', 'MANAGER']}>
                  <TechnicianWorkspace />
                </RoleGuard>
              }
            />
              <Route
              path="/qa-queue"
              element={
                <RoleGuard allowedRoles={['QA_OFFICER', 'ADMIN', 'MANAGER']}>
                  <QaQueue />
                </RoleGuard>
              }
            />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}