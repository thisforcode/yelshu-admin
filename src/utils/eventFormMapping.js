import { FIXED_EVENT_FIELD_IDS, CORE_REQUIRED_EVENT_FIELD_IDS } from '../types/formDefinition';

/**
 * Format a Date for datetime-local input (YYYY-MM-DDTHH:mm).
 * @param {Date} d
 * @returns {string}
 */
export function toLocalDatetime(d) {
  if (!d || !(d instanceof Date) || isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day}T${h}:${min}`;
}

/**
 * Format a Date for date input (YYYY-MM-DD).
 * @param {Date} d
 * @returns {string}
 */
export function toLocalDate(d) {
  if (!d || !(d instanceof Date) || isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

/**
 * Get raw value from event (handles Firestore Timestamp).
 * @param {unknown} v
 * @returns {Date|null}
 */
function toDate(v) {
  if (!v) return null;
  if (v && typeof v.toDate === 'function') return v.toDate();
  if (v instanceof Date) return v;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

/**
 * Build form values object from an event document and form fields.
 * Used when editing an event with a form template.
 * @param {Record<string, unknown>} event - event doc (may have Timestamps)
 * @param {import('../types/formDefinition').FormFieldDefinition[]} fields
 * @returns {Record<string, unknown>}
 */
export function eventToFormValues(event, fields) {
  const values = {};
  const customFields = event.customFields || {};
  for (const field of fields || []) {
    const id = field.id;
    const raw = FIXED_EVENT_FIELD_IDS.includes(id) ? event[id] : customFields[id];
    if (field.type === 'datetime' || field.type === 'date') {
      const d = toDate(raw);
      values[id] = field.type === 'datetime' ? toLocalDatetime(d) : toLocalDate(d);
    } else if (field.type === 'checkbox') {
      values[id] = !!raw;
    } else if (raw !== undefined && raw !== null) {
      values[id] = raw;
    } else {
      values[id] = field.defaultValue ?? '';
    }
  }
  return values;
}

/**
 * Build initial form values from a template (for create).
 * @param {import('../types/formDefinition').FormFieldDefinition[]} fields
 * @returns {Record<string, unknown>}
 */
export function getInitialValuesFromTemplate(fields) {
  const values = {};
  for (const field of fields || []) {
    if (field.type === 'checkbox') {
      values[field.id] = !!field.defaultValue;
    } else {
      values[field.id] = field.defaultValue ?? '';
    }
  }
  return values;
}

/**
 * Initial values for core required event fields (empty strings for datetime/text).
 * @returns {Record<string, string>}
 */
export function getInitialValuesForCoreFields() {
  const values = {};
  for (const id of CORE_REQUIRED_EVENT_FIELD_IDS) {
    values[id] = '';
  }
  return values;
}

/**
 * Validate that core required event fields are present and valid.
 * @param {Record<string, unknown>} values
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateCoreEventFields(values) {
  const errors = {};
  for (const id of CORE_REQUIRED_EVENT_FIELD_IDS) {
    const v = values[id];
    const empty = v === undefined || v === null || (typeof v === 'string' && !v.trim());
    if (empty) {
      const labels = {
        name: 'Event name',
        startDate: 'Event start date & time',
        endDate: 'Event end date & time',
        registrationStart: 'Registration start date & time',
        registrationEnd: 'Registration end date & time',
      };
      errors[id] = `${labels[id] || id} is required`;
    }
  }
  if (values.startDate && values.endDate) {
    const start = new Date(values.startDate);
    const end = new Date(values.endDate);
    if (end < start) errors.endDate = 'Event end must be after event start';
  }
  if (values.registrationStart && values.registrationEnd) {
    const rStart = new Date(values.registrationStart);
    const rEnd = new Date(values.registrationEnd);
    if (rEnd < rStart) errors.registrationEnd = 'Registration end must be after registration start';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/**
 * Filter template fields to only those that are not core required (i.e. custom fields for form builder).
 * @param {import('../types/formDefinition').FormFieldDefinition[]} fields
 * @returns {import('../types/formDefinition').FormFieldDefinition[]}
 */
export function getCustomFieldsFromTemplate(fields) {
  if (!Array.isArray(fields)) return [];
  return fields.filter((f) => !CORE_REQUIRED_EVENT_FIELD_IDS.includes(f.id));
}

/**
 * Build event payload from form values and template for create/update.
 * Fixed fields go to root; others to customFields. Dates converted to Date.
 * @param {Record<string, unknown>} values
 * @param {import('../types/formDefinition').FormFieldDefinition[]} fields
 * @param {string|null} formTemplateId
 * @param {{ generatePublicUrl?: boolean }} [options]
 * @returns {Record<string, unknown>}
 */
export function formValuesToEventPayload(values, fields, formTemplateId, options = {}) {
  const root = { formTemplateId: formTemplateId || undefined };
  const customFields = {};

  const dateFieldIds = new Set(
    (fields || []).filter((f) => f.type === 'date' || f.type === 'datetime').map((f) => f.id)
  );

  for (const field of fields || []) {
    const id = field.id;
    let value = values[id];
    if (value === undefined) continue;
    if (dateFieldIds.has(id) && value) {
      value = new Date(value);
    }
    if (field.type === 'number' && value !== '') {
      value = Number(value);
    }
    if (FIXED_EVENT_FIELD_IDS.includes(id)) {
      root[id] = value;
    } else {
      customFields[id] = value;
    }
  }

  // Legacy fixed fields that might not be in template
  if (root.tags && typeof root.tags === 'string') {
    root.tags = root.tags.split(',').map((t) => t.trim()).filter(Boolean);
  }
  if (root.maxAttendees === '') root.maxAttendees = null;
  if (Object.keys(customFields).length) root.customFields = customFields;

  if (options.generatePublicUrl) {
    const part = () => Math.random().toString(36).slice(2, 12);
    root.publicRegistrationId = (part() + part()).slice(0, 20);
  }

  return root;
}
