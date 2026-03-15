// Super Admin Console Utilities
// Run these functions in your browser console to verify super admin setup

import { db } from './firebase';
import { collection, getDocs, doc, getDoc } from 'firebase/firestore';

// Check if a specific email is a super admin
export const checkSuperAdmin = async (email) => {
  try {
    const superAdminRef = doc(db, 'superAdmins', email);
    const snap = await getDoc(superAdminRef);
    
    if (snap.exists()) {
      console.log('✅ Super admin found:', snap.data());
      return snap.data();
    } else {
      console.log('❌ Super admin not found for email:', email);
      return null;
    }
  } catch (error) {
    console.error('Error checking super admin:', error);
    return null;
  }
};

// List all super admins
export const listAllSuperAdmins = async () => {
  try {
    const superAdminsRef = collection(db, 'superAdmins');
    const snapshot = await getDocs(superAdminsRef);
    
    if (snapshot.empty) {
      console.log('ℹ️ No super admins found');
      return [];
    }
    
    const superAdmins = [];
    snapshot.forEach((doc) => {
      const data = { id: doc.id, ...doc.data() };
      superAdmins.push(data);
      console.log('Super admin:', data);
    });
    
    console.log(`Found ${superAdmins.length} super admin(s)`);
    return superAdmins;
  } catch (error) {
    console.error('Error listing super admins:', error);
    return [];
  }
};

// Verify Firestore rules are working
export const testFirestoreRules = async () => {
  try {
    console.log('Testing Firestore rules...');
    
    // Test reading superAdmins collection
    const superAdminsRef = collection(db, 'superAdmins');
    await getDocs(superAdminsRef);
    console.log('✅ Can read superAdmins collection');
    
    // Test reading tenants collection
    const tenantsRef = collection(db, 'tenants');
    await getDocs(tenantsRef);
    console.log('✅ Can read tenants collection');
    
    console.log('🎉 Firestore rules test passed');
    return true;
  } catch (error) {
    console.error('❌ Firestore rules test failed:', error);
    return false;
  }
};

// Instructions for console usage
console.log(`
🔧 Super Admin Console Utilities:

To check if an email is a super admin:
  checkSuperAdmin('your-email@example.com')

To list all super admins:
  listAllSuperAdmins()

To test Firestore rules:
  testFirestoreRules()

Example usage:
  const superAdmins = await listAllSuperAdmins();
  const isAdmin = await checkSuperAdmin('test@example.com');
`);

// Export for module usage
window.superAdminUtils = {
  checkSuperAdmin,
  listAllSuperAdmins,
  testFirestoreRules
};