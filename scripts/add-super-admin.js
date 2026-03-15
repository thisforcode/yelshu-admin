/**
 * CLI script to add a super admin to Firestore.
 * Uses Firebase Admin SDK (service account). Run from project root:
 *   npm run add-super-admin -- email@example.com
 *
 * Prerequisite: Set GOOGLE_APPLICATION_CREDENTIALS to your service account JSON path,
 * or place serviceAccountKey.json in the project root or in scripts/.
 */

const path = require('path');
const fs = require('fs');

// If no env set, try default key locations: project root, then scripts/
if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  const cwd = process.cwd();
  const rootKey = path.join(cwd, 'serviceAccountKey.json');
  const scriptsKey = path.join(cwd, 'scripts', 'serviceAccountKey.json');
  if (fs.existsSync(rootKey)) {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = rootKey;
  } else if (fs.existsSync(scriptsKey)) {
    process.env.GOOGLE_APPLICATION_CREDENTIALS = scriptsKey;
  }
}

const admin = require('firebase-admin');

const email = process.argv[2];
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

if (!email || !email.trim()) {
  console.error('Error: Email is required.');
  console.error('Usage: npm run add-super-admin -- email@example.com');
  process.exit(1);
}

const trimmedEmail = email.trim();
if (!emailRegex.test(trimmedEmail)) {
  console.error('Error: Invalid email format.');
  process.exit(1);
}

if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  console.error('Error: Firebase service account key not found.');
  console.error('Set GOOGLE_APPLICATION_CREDENTIALS to your key file path, or add serviceAccountKey.json to the project root or scripts/.');
  console.error('Download from Firebase Console > Project Settings > Service accounts > Generate new private key.');
  process.exit(1);
}

async function main() {
  if (!admin.apps.length) {
    admin.initializeApp();
  }
  const db = admin.firestore();

  const superAdminsRef = db.collection('superAdmins');
  const docRef = superAdminsRef.doc(trimmedEmail);

  const data = {
    email: trimmedEmail,
    role: 'super-admin',
    active: true,
    createdAt: admin.firestore.FieldValue.serverTimestamp(),
    addedBy: 'cli-script',
  };

  await docRef.set(data);
  console.log('Successfully added super admin:', trimmedEmail);
  console.log('Have the user logout and login again to get redirected to /super-admin.');
}

main().catch((err) => {
  console.error('Failed to add super admin:', err.message);
  process.exit(1);
});
