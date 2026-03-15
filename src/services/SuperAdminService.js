import { 
  collection, 
  collectionGroup,
  getDocs, 
  doc, 
  getDoc, 
  setDoc,
  query,
  orderBy
} from 'firebase/firestore';
import { db } from '../firebase';

class SuperAdminService {
  constructor() {
    this.superAdminsCollection = 'superAdmins';
    this.tenantsCollection = 'tenants';
  }

  // Check if a user is a super admin
  async isSuperAdmin(userEmail) {
    try {
      const superAdminRef = doc(db, this.superAdminsCollection, userEmail);
      const snap = await getDoc(superAdminRef);
      
      if (snap.exists()) {
        const data = snap.data();
        return data.active === true && data.role === 'super-admin';
      }
      
      return false;
    } catch (error) {
      console.error('Error checking super admin status:', error);
      return false;
    }
  }

  // Get tenant ID from a document path like "tenants/tenantId/events/eventId" or "tenants/tenantId/users/userId"
  _tenantIdFromPath(path) {
    const parts = path.split('/');
    return parts.length >= 2 ? parts[1] : null;
  }

  // Get all tenants: from tenant docs AND by discovering from events/users subcollections (so we show all data even without tenant metadata docs)
  async getAllTenants() {
    try {
      const tenantIdsFromDocs = new Set();
      const tenantMetadata = new Map(); // tenantId -> { name, email, ... }

      // 1. Tenant metadata docs (may be empty if no tenant has logged in since we added metadata)
      const tenantsRef = collection(db, this.tenantsCollection);
      const tenantsSnapshot = await getDocs(tenantsRef);
      tenantsSnapshot.docs.forEach((d) => {
        tenantIdsFromDocs.add(d.id);
        tenantMetadata.set(d.id, { id: d.id, ...d.data() });
      });

      // 2. Discover tenants from events (collection group = all tenants/*/events)
      const eventsByTenant = new Map(); // tenantId -> event docs with data
      let eventsSnap;
      try {
        const eventsGroup = collectionGroup(db, 'events');
        eventsSnap = await getDocs(eventsGroup);
      } catch (e) {
        console.warn('Collection group events not allowed or failed:', e);
        eventsSnap = { docs: [] };
      }
      eventsSnap.docs.forEach((d) => {
        const tenantId = this._tenantIdFromPath(d.ref.path);
        if (tenantId) {
          tenantIdsFromDocs.add(tenantId);
          if (!eventsByTenant.has(tenantId)) eventsByTenant.set(tenantId, []);
          const data = d.data();
          const createdAt = data.createdAt && (data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt));
          eventsByTenant.get(tenantId).push({ id: d.id, ...data, createdAt });
        }
      });

      // 3. Discover tenants from users (collection group = all tenants/*/users)
      const usersByTenant = new Map();
      let usersSnap;
      try {
        const usersGroup = collectionGroup(db, 'users');
        usersSnap = await getDocs(usersGroup);
      } catch (e) {
        console.warn('Collection group users not allowed or failed:', e);
        usersSnap = { docs: [] };
      }
      usersSnap.docs.forEach((d) => {
        const tenantId = this._tenantIdFromPath(d.ref.path);
        if (tenantId) tenantIdsFromDocs.add(tenantId);
        if (tenantId) {
          if (!usersByTenant.has(tenantId)) usersByTenant.set(tenantId, []);
          usersByTenant.get(tenantId).push(d);
        }
      });

      // 4. Profile subcollection: get email/displayName per tenant (set on login)
      const profileByTenant = new Map();
      let profileSnap;
      try {
        const profileGroup = collectionGroup(db, 'profile');
        profileSnap = await getDocs(profileGroup);
      } catch (e) {
        console.warn('Collection group profile not allowed or failed:', e);
        profileSnap = { docs: [] };
      }
      profileSnap.docs.forEach((d) => {
        const tenantId = this._tenantIdFromPath(d.ref.path);
        if (tenantId) {
          const data = d.data();
          profileByTenant.set(tenantId, {
            email: data.email || null,
            name: data.displayName || data.email || null
          });
        }
      });

      // 5. Build tenant list with counts and recent events; merge profile email/name when tenant doc has none
      const tenants = [];
      for (const tenantId of tenantIdsFromDocs) {
        const meta = tenantMetadata.get(tenantId) || { id: tenantId };
        const profile = profileByTenant.get(tenantId);
        if (profile) {
          if (!meta.email && profile.email) meta.email = profile.email;
          if (!meta.name && profile.name) meta.name = profile.name;
        }
        const eventList = eventsByTenant.get(tenantId) || [];
        const userList = usersByTenant.get(tenantId) || [];
        const eventsCount = eventList.length;
        const usersCount = userList.length;
        const sortedEvents = [...eventList].sort((a, b) => {
          const aT = a.createdAt && (a.createdAt.toDate ? a.createdAt.toDate() : new Date(a.createdAt));
          const bT = b.createdAt && (b.createdAt.toDate ? b.createdAt.toDate() : new Date(b.createdAt));
          return (bT || 0) - (aT || 0);
        });
        const recentEvents = sortedEvents.slice(0, 3).map((ev) => ({
          ...ev,
          createdAt: ev.createdAt && (ev.createdAt.toDate ? ev.createdAt.toDate().toISOString() : ev.createdAt)
        }));
        const lastActivity = recentEvents.length > 0 ? (recentEvents[0].createdAt || null) : null;

        tenants.push({
          id: tenantId,
          ...meta,
          eventsCount,
          usersCount,
          recentEvents,
          lastActivity: lastActivity ? lastActivity.toISOString ? lastActivity.toISOString() : lastActivity : null
        });
      }

      return tenants.sort((a, b) => {
        const aDate = a.lastActivity || a.createdAt;
        const bDate = b.lastActivity || b.createdAt;
        return new Date(bDate || 0) - new Date(aDate || 0);
      });
    } catch (error) {
      console.error('Error fetching all tenants:', error);
      throw new Error('Failed to fetch tenants data');
    }
  }

  // Get detailed tenant information (works even when tenant metadata doc is missing)
  async getTenantDetails(tenantId) {
    try {
      const tenantRef = doc(db, this.tenantsCollection, tenantId);
      const tenantSnap = await getDoc(tenantRef);
      let tenantData = tenantSnap.exists()
        ? { id: tenantId, ...tenantSnap.data() }
        : { id: tenantId, name: null, email: null };
      // If no email/name, try profile subcollection (set on login)
      if ((!tenantData.email || !tenantData.name)) {
        try {
          const profileRef = doc(db, this.tenantsCollection, tenantId, 'profile', 'me');
          const profileSnap = await getDoc(profileRef);
          if (profileSnap.exists()) {
            const p = profileSnap.data();
            if (!tenantData.email && p.email) tenantData = { ...tenantData, email: p.email };
            if (!tenantData.name && (p.displayName || p.email)) tenantData = { ...tenantData, name: p.displayName || p.email };
          }
        } catch (_) { /* ignore */ }
      }

      // Get all events for this tenant
      const eventsRef = collection(db, `tenants/${tenantId}/events`);
      const eventsQuery = query(eventsRef, orderBy('createdAt', 'desc'));
      const eventsSnapshot = await getDocs(eventsQuery);
      
      const events = [];
      eventsSnapshot.forEach(doc => {
        events.push({ id: doc.id, ...doc.data() });
      });
      
      // Get all users for this tenant from Firestore
      const usersRef = collection(db, `tenants/${tenantId}/users`);
      const usersSnapshot = await getDocs(usersRef);
      
      const users = [];
      usersSnapshot.forEach(doc => {
        const userData = { id: doc.id, ...doc.data() };
        // Only include active users
        if (userData.status === 1 || userData.status === '1') {
          users.push(userData);
        }
      });
      
      // Group users by event
      const usersByEvent = {};
      events.forEach(event => {
        usersByEvent[event.id] = {
          ...event,
          users: users.filter(user => user.eventId === event.id || user['event-id'] === event.id)
        };
      });
      
      return {
        tenant: tenantData,
        events,
        users,
        usersByEvent,
        stats: {
          totalEvents: events.length,
          totalUsers: users.length,
          activeEvents: events.filter(e => e.status === 'active').length
        }
      };
      
    } catch (error) {
      console.error('Error fetching tenant details:', error);
      throw new Error('Failed to fetch tenant details');
    }
  }

  // Update tenant display name (super admin or tenant)
  async updateTenantName(tenantId, name) {
    try {
      const tenantRef = doc(db, this.tenantsCollection, tenantId);
      await setDoc(tenantRef, { id: tenantId, name: name || null, updatedAt: new Date().toISOString() }, { merge: true });
      return { id: tenantId, name: name || null };
    } catch (error) {
      console.error('Error updating tenant name:', error);
      throw new Error('Failed to update tenant name');
    }
  }

  // Get system-wide statistics
  async getSystemStats() {
    try {
      const tenants = await this.getAllTenants();
      
      const stats = {
        totalTenants: tenants.length,
        totalEvents: tenants.reduce((sum, tenant) => sum + (tenant.eventsCount || 0), 0),
        totalUsers: tenants.reduce((sum, tenant) => sum + (tenant.usersCount || 0), 0),
        activeTenants: tenants.filter(tenant => {
          // Consider tenant active if they have events or recent activity
          const hasRecentActivity = tenant.lastActivity && 
            new Date() - new Date(tenant.lastActivity) < 30 * 24 * 60 * 60 * 1000; // 30 days
          return tenant.eventsCount > 0 || hasRecentActivity;
        }).length
      };
      
      return stats;
      
    } catch (error) {
      console.error('Error fetching system stats:', error);
      throw new Error('Failed to fetch system statistics');
    }
  }

  // Search across all tenants
  async searchTenants(searchTerm) {
    try {
      const tenants = await this.getAllTenants();
      
      if (!searchTerm.trim()) return tenants;
      
      const term = searchTerm.toLowerCase();
      return tenants.filter(tenant => 
        (tenant.name && tenant.name.toLowerCase().includes(term)) ||
        (tenant.email && tenant.email.toLowerCase().includes(term)) ||
        (tenant.id && tenant.id.toLowerCase().includes(term)) ||
        (tenant.recentEvents && tenant.recentEvents.some(event => 
          event.name && event.name.toLowerCase().includes(term)
        ))
      );
      
    } catch (error) {
      console.error('Error searching tenants:', error);
      throw new Error('Failed to search tenants');
    }
  }

  // Create or update tenant metadata
  async createTenantMetadata(tenantId, metadata) {
    try {
      const tenantRef = doc(db, this.tenantsCollection, tenantId);
      const tenantData = {
        id: tenantId,
        createdAt: new Date().toISOString(),
        ...metadata
      };
      
      await setDoc(tenantRef, tenantData, { merge: true });
      return tenantData;
      
    } catch (error) {
      console.error('Error creating tenant metadata:', error);
      throw new Error('Failed to create tenant metadata');
    }
  }
}

// Factory function to create SuperAdminService
export const createSuperAdminService = () => {
  return new SuperAdminService();
};

export default SuperAdminService;