const { setGlobalOptions } = require('firebase-functions/v2');

// Set global options for all functions
setGlobalOptions({
  region: 'asia-south1', // Match your Firestore location
});

// Super admin is managed via CLI script (scripts/add-super-admin.js); no Cloud Functions needed
module.exports = {};