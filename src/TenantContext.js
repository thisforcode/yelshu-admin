import React, { createContext, useContext, useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { createSuperAdminService } from './services/SuperAdminService';

// Create the context
const TenantContext = createContext();

// Custom hook to use the tenant context
export const useTenant = () => {
  const context = useContext(TenantContext);
  if (context === undefined) {
    throw new Error('useTenant must be used within a TenantProvider');
  }
  return context;
};

// Tenant Provider component
export const TenantProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [tenantId, setTenantId] = useState(null);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [roleLoading, setRoleLoading] = useState(true);
  const [tenantLogoUrl, setTenantLogoUrl] = useState(null);

  // Fetch tenant doc (logo, name) when tenant user is logged in
  useEffect(() => {
    if (!tenantId || isSuperAdmin) {
      setTenantLogoUrl(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'tenants', tenantId));
        if (cancelled) return;
        if (snap.exists()) {
          setTenantLogoUrl(snap.data().logoUrl || null);
        } else {
          setTenantLogoUrl(null);
        }
      } catch (err) {
        if (!cancelled) setTenantLogoUrl(null);
      }
    })();
    return () => { cancelled = true; };
  }, [tenantId, isSuperAdmin]);

  const refreshTenantInfo = React.useCallback(async () => {
    if (!tenantId) return;
    try {
      const snap = await getDoc(doc(db, 'tenants', tenantId));
      if (snap.exists()) {
        setTenantLogoUrl(snap.data().logoUrl || null);
      } else {
        setTenantLogoUrl(null);
      }
    } catch (err) {
      console.warn('Failed to refresh tenant info:', err);
    }
  }, [tenantId]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      console.log('Auth state changed:', user ? 'authenticated' : 'not authenticated');
      
      if (user) {
        setCurrentUser(user);
        setAuthError(null);
        
        // Check if user is super admin first; super admins are not tenants
        setRoleLoading(true);
        try {
          const superAdminService = createSuperAdminService();
          const isSuper = await superAdminService.isSuperAdmin(user.email);
          setIsSuperAdmin(isSuper);
          // Only set tenantId for non–super-admin users (tenant ID = user UID)
          setTenantId(isSuper ? null : user.uid);
          // Ensure tenant metadata doc exists so super admin can list and count tenants
          if (!isSuper && user.uid) {
            try {
              const now = new Date().toISOString();
              await setDoc(
                doc(db, 'tenants', user.uid),
                {
                  id: user.uid,
                  name: user.displayName || user.email || user.uid,
                  email: user.email || null,
                  updatedAt: now
                },
                { merge: true }
              );
              // Store email in profile subcollection so super admin can show it when tenant doc is missing
              await setDoc(
                doc(db, 'tenants', user.uid, 'profile', 'me'),
                {
                  email: user.email || null,
                  displayName: user.displayName || null,
                  updatedAt: now
                },
                { merge: true }
              );
            } catch (metaErr) {
              console.warn('Could not ensure tenant metadata:', metaErr);
            }
          }
          console.log('Super admin check:', { email: user.email, isSuperAdmin: isSuper });
        } catch (error) {
          console.error('Error checking super admin status:', error);
          setIsSuperAdmin(false);
          setTenantId(user.uid);
        } finally {
          setRoleLoading(false);
        }
        
        // Update session storage to maintain consistency
        sessionStorage.setItem('user', JSON.stringify(user));
      } else {
        setCurrentUser(null);
        setTenantId(null);
        setTenantLogoUrl(null);
        setAuthError(null);
        setIsSuperAdmin(false);
        setRoleLoading(false);
        sessionStorage.removeItem('user');
      }
      setLoading(false);
    }, (error) => {
      console.error('Auth state change error:', error);
      setAuthError(error);
      setIsSuperAdmin(false);
      setRoleLoading(false);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Helper function to get tenant-scoped collection path
  const getTenantCollection = (collectionName) => {
    if (!tenantId) {
      throw new Error('No tenant ID available');
    }
    return `tenants/${tenantId}/${collectionName}`;
  };

  // Helper function to check if user has access to data
  const hasAccess = (dataOwnerId) => {
    return tenantId === dataOwnerId;
  };

  const value = {
    currentUser,
    tenantId,
    selectedEventId,
    setSelectedEventId,
    loading,
    authError,
    getTenantCollection,
    hasAccess,
    isAuthenticated: !!currentUser,
    isSuperAdmin,
    roleLoading,
    tenantLogoUrl,
    refreshTenantInfo
  };

  return (
    <TenantContext.Provider value={value}>
      {children}
    </TenantContext.Provider>
  );
};

export default TenantContext;