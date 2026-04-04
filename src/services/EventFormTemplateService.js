import {
  collection,
  getDocs,
  getDoc,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import { db, auth } from '../firebase';

const TEMPLATES_COLLECTION = 'eventFormTemplates';

class EventFormTemplateService {
  constructor(tenantId) {
    if (!tenantId) {
      throw new Error('TenantId is required for EventFormTemplateService');
    }
    this.tenantId = tenantId;
    this.collectionPath = `tenants/${tenantId}/${TEMPLATES_COLLECTION}`;
  }

  async _waitForAuth() {
    return new Promise((resolve, reject) => {
      if (auth.currentUser) {
        resolve(auth.currentUser);
        return;
      }
      const timeout = setTimeout(() => {
        unsubscribe();
        reject(new Error('Authentication timeout'));
      }, 10000);
      const unsubscribe = auth.onAuthStateChanged((user) => {
        clearTimeout(timeout);
        unsubscribe();
        if (user) resolve(user);
        else reject(new Error('User not authenticated'));
      });
    });
  }

  /** @returns {Promise<import('../types/formDefinition').EventFormTemplate[]>} */
  async getTemplates() {
    await this._waitForAuth();
    const ref = collection(db, this.collectionPath);
    const q = query(ref, orderBy('name'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  /** @returns {Promise<import('../types/formDefinition').EventFormTemplate|null>} */
  async getTemplate(templateId) {
    await this._waitForAuth();
    const ref = doc(db, this.collectionPath, templateId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return { id: snap.id, ...snap.data() };
  }

  /** @returns {Promise<import('../types/formDefinition').EventFormTemplate|null>} - the default template, or null */
  async getDefaultTemplate() {
    await this._waitForAuth();
    const ref = collection(db, this.collectionPath);
    const q = query(ref, where('isDefault', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...d.data() };
  }

  /**
   * @param {{ name: string, fields: import('../types/formDefinition').FormFieldDefinition[], isDefault?: boolean }} data
   * @returns {Promise<{ id: string } & import('../types/formDefinition').EventFormTemplate>}
   */
  async createTemplate(data) {
    await this._waitForAuth();
    const ref = collection(db, this.collectionPath);
    const payload = {
      name: data.name || 'Untitled template',
      fields: Array.isArray(data.fields) ? data.fields : [],
      isDefault: !!data.isDefault,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const docRef = await addDoc(ref, payload);
    if (payload.isDefault) {
      await this._clearOtherDefaults(docRef.id);
    }
    return { id: docRef.id, ...payload };
  }

  /**
   * @param {string} templateId
   * @param {{ name?: string, fields?: import('../types/formDefinition').FormFieldDefinition[], isDefault?: boolean }} data
   */
  async updateTemplate(templateId, data) {
    await this._waitForAuth();
    const ref = doc(db, this.collectionPath, templateId);
    const payload = {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.fields !== undefined && { fields: data.fields }),
      ...(data.isDefault !== undefined && { isDefault: data.isDefault }),
      updatedAt: serverTimestamp(),
    };
    await updateDoc(ref, payload);
    if (payload.isDefault) {
      await this._clearOtherDefaults(templateId);
    }
  }

  async deleteTemplate(templateId) {
    await this._waitForAuth();
    const ref = doc(db, this.collectionPath, templateId);
    await deleteDoc(ref);
  }

  /** Set one template as default; clear isDefault on all others. */
  async setDefaultTemplate(templateId) {
    await this._waitForAuth();
    await this._clearOtherDefaults(templateId);
    const ref = doc(db, this.collectionPath, templateId);
    await updateDoc(ref, { isDefault: true, updatedAt: serverTimestamp() });
  }

  async _clearOtherDefaults(exceptId) {
    const ref = collection(db, this.collectionPath);
    const q = query(ref, where('isDefault', '==', true));
    const snap = await getDocs(q);
    const toClear = snap.docs.filter((d) => d.id !== exceptId);
    if (toClear.length === 0) return;
    const batch = writeBatch(db);
    toClear.forEach((d) => {
      batch.update(d.ref, { isDefault: false, updatedAt: serverTimestamp() });
    });
    await batch.commit();
  }
}

export const createEventFormTemplateService = (tenantId) => {
  return new EventFormTemplateService(tenantId);
};

export default EventFormTemplateService;
