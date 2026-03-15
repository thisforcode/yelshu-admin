import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { doc, setDoc } from 'firebase/firestore';
import { storage, db } from '../firebase';

/** Fixed path per tenant; uploading again overwrites = one logo per tenant in bucket */
const LOGO_STORAGE_PATH = (tenantId) => `tenants/${tenantId}/logo.jpg`;

/**
 * Process image (crop, resize, compress), upload to Storage bucket, save download URL in Firestore.
 * Each upload overwrites the previous file at tenants/{tenantId}/logo.jpg.
 * @param {string} tenantId - Tenant (user) ID
 * @param {File} file - Image file (e.g. PNG, JPEG)
 * @returns {Promise<string>} - Download URL of the uploaded logo
 */
export async function uploadTenantLogo(tenantId, file) {
  if (!tenantId || !file) {
    throw new Error('Tenant ID and file are required');
  }
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select an image file (PNG, JPEG, etc.)');
  }

  const { processLogoToDataUrl } = await import('../utils/logoImageUtils');
  const dataUrl = await processLogoToDataUrl(file, { maxSizePx: 256, maxSizeKb: 50 });
  const blob = await (await fetch(dataUrl)).blob();

  const storageRef = ref(storage, LOGO_STORAGE_PATH(tenantId));
  await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
  const downloadURL = await getDownloadURL(storageRef);

  const tenantRef = doc(db, 'tenants', tenantId);
  await setDoc(
    tenantRef,
    {
      logoUrl: downloadURL,
      updatedAt: new Date().toISOString()
    },
    { merge: true }
  );

  return downloadURL;
}

const TenantSettingsService = { uploadTenantLogo };
export default TenantSettingsService;
