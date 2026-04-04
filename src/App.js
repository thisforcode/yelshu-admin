import React, { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from './firebase';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { TenantProvider, useTenant } from './TenantContext';

import BulkQRGenerator from './BulkQRGenerator';
import Events from './Events';
import CreateEvent from './CreateEvent';
import EditEvent from './EditEvent';
import PublicRegister from './PublicRegister';
import Login from './Login';
import Dashboard from './Dashboard';
import Users from './Users';
import Settings from './Settings';
import FormBuilder from './FormBuilder';
import CustomEvent from './CustomEvent';
import SidebarLayout from './SidebarLayout';
import SuperAdminDashboard from './SuperAdminDashboard';
import TenantDetail from './TenantDetail';

function Spinner() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-50">
      <div className="text-center">
        <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm text-slate-500">Loading...</p>
      </div>
    </div>
  );
}

function AppContent() {
  const { isAuthenticated, loading, isSuperAdmin, roleLoading } = useTenant();
  const [user, setUser] = useState(() => {
    const u = sessionStorage.getItem('user');
    return u ? JSON.parse(u) : null;
  });

  const handleLogin = (userObj) => {
    setUser(userObj);
    sessionStorage.setItem('user', JSON.stringify(userObj));
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error('Error signing out:', err);
    }
    setUser(null);
    sessionStorage.removeItem('user');
  };

  function PrivateRoute({ children }) {
    if (loading || roleLoading) return <Spinner />;
    if (!isAuthenticated && !user) return <Navigate to="/login" replace />;
    if (isSuperAdmin) return <Navigate to="/super-admin" replace />;
    return children;
  }

  function PublicRoute({ children }) {
    if (loading || roleLoading) return <Spinner />;
    return (!isAuthenticated && !user) ? children : <Navigate to={isSuperAdmin ? "/super-admin" : "/dashboard"} replace />;
  }

  function SuperAdminRoute({ children }) {
    if (loading || roleLoading) return <Spinner />;
    if (!isAuthenticated && !user) return <Navigate to="/login" replace />;
    return isSuperAdmin ? children : <Navigate to="/dashboard" replace />;
  }

  if (loading || roleLoading) return <Spinner />;

  return (
    <Router>
      <Routes>
        <Route path="/login" element={
          <PublicRoute><Login onLogin={handleLogin} /></PublicRoute>
        } />

        <Route path="/super-admin" element={
          <SuperAdminRoute><SuperAdminDashboard onLogout={handleLogout} /></SuperAdminRoute>
        } />
        <Route path="/super-admin/tenant/:tenantId" element={
          <SuperAdminRoute><TenantDetail onLogout={handleLogout} /></SuperAdminRoute>
        } />

        <Route element={<PrivateRoute><SidebarLayout onLogout={handleLogout} /></PrivateRoute>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/events" element={<Events />} />
          <Route path="/create-event" element={<CreateEvent />} />
          <Route path="/custom-event" element={<CustomEvent />} />
          <Route path="/edit-event/:eventId" element={<EditEvent />} />
          <Route path="/users" element={<Users />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/form-builder" element={<FormBuilder />} />
          <Route path="/bulk-qr-generator" element={<BulkQRGenerator />} />
        </Route>

        <Route path="/r/:tenantId/:eventId/:token" element={<PublicRegister />} />
        <Route path="*" element={
          <Navigate to={
            (isAuthenticated || user) ? (isSuperAdmin ? "/super-admin" : "/dashboard") : "/login"
          } replace />
        } />
      </Routes>
    </Router>
  );
}

function App() {
  return (
    <TenantProvider>
      <AppContent />
    </TenantProvider>
  );
}

export default App;
