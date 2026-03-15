import React, { useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from './firebase';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { TenantProvider, useTenant } from './TenantContext';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';

import BulkQRGenerator from './BulkQRGenerator';
import Events from './Events';
import CreateEvent from './CreateEvent';
import EditEvent from './EditEvent';
import PublicRegister from './PublicRegister';

import Login from './Login';
import Dashboard from './Dashboard';
import Users from './Users';
import Settings from './Settings';
import SidebarLayout from './SidebarLayout';

// Super Admin Components
import SuperAdminDashboard from './SuperAdminDashboard';
import TenantDetail from './TenantDetail';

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
      // Sign out from Firebase to ensure auth state changes propagate to TenantContext
      await signOut(auth);
    } catch (err) {
      console.error('Error signing out:', err);
    }
    // Clear local session state regardless
    setUser(null);
    sessionStorage.removeItem('user');
  };

  function PrivateRoute({ children }) {
    if (loading || roleLoading) return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: 'background.default' }}>
        <Typography color="text.secondary">Loading...</Typography>
      </Box>
    );
    if (!isAuthenticated && !user) return <Navigate to="/login" replace />;
    // Super admins only use super-admin routes, not tenant dashboard
    if (isSuperAdmin) return <Navigate to="/super-admin" replace />;
    return children;
  }

  function PublicRoute({ children }) {
    if (loading || roleLoading) return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: 'background.default' }}>
        <Typography color="text.secondary">Loading...</Typography>
      </Box>
    );
    return (!isAuthenticated && !user) ? children : <Navigate to={isSuperAdmin ? "/super-admin" : "/dashboard"} replace />;
  }

  function SuperAdminRoute({ children }) {
    if (loading || roleLoading) return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: 'background.default' }}>
        <Typography color="text.secondary">Loading...</Typography>
      </Box>
    );
    if (!isAuthenticated && !user) return <Navigate to="/login" replace />;
    return isSuperAdmin ? children : <Navigate to="/dashboard" replace />;
  }

  if (loading || roleLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', bgcolor: 'background.default' }}>
        <Box sx={{ textAlign: 'center' }}>
          <CircularProgress sx={{ mb: 2 }} />
          <Typography color="text.secondary">Loading...</Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Router>
      <Routes>
        <Route path="/login" element={
          <PublicRoute>
            <Login onLogin={handleLogin} />
          </PublicRoute>
        } />
        
        {/* Super Admin Routes */}
        <Route path="/super-admin" element={
          <SuperAdminRoute>
            <SuperAdminDashboard onLogout={handleLogout} />
          </SuperAdminRoute>
        } />
        <Route path="/super-admin/tenant/:tenantId" element={
          <SuperAdminRoute>
            <TenantDetail onLogout={handleLogout} />
          </SuperAdminRoute>
        } />
        
        {/* Regular Tenant Routes */}
        <Route element={<PrivateRoute><SidebarLayout onLogout={handleLogout} /></PrivateRoute>}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/events" element={<Events />} />
          <Route path="/create-event" element={<CreateEvent />} />
          <Route path="/edit-event/:eventId" element={<EditEvent />} />
          <Route path="/users" element={<Users />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/bulk-qr-generator" element={<BulkQRGenerator />} />
        </Route>
        
        {/* Public registration route (no auth required) */}
        <Route path="/r/:tenantId/:eventId/:token" element={<PublicRegister />} />
        <Route path="*" element={
          <Navigate to={
            (isAuthenticated || user) 
              ? (isSuperAdmin ? "/super-admin" : "/dashboard") 
              : "/login"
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
