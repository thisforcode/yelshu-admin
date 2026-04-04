/**
 * Form definition types for user-defined event forms.
 * Used by EventFormTemplateService and DynamicEventForm.
 */

/** @typedef {'text'|'textarea'|'number'|'email'|'phone'|'date'|'datetime'|'dropdown'|'autocomplete'|'checkbox'|'url'} FieldType */

/**
 * @typedef {Object} ValidationConfig
 * @property {number} [minLength]
 * @property {number} [maxLength]
 * @property {string} [pattern] - regex string
 * @property {string} [patternMessage]
 * @property {number} [min] - for number
 * @property {number} [max] - for number
 */

/**
 * Column span in a two-column layout: 1 = half width, 2 = full width.
 * @typedef {1|2} ColumnSpan
 */

/**
 * @typedef {Object} FormFieldDefinition
 * @property {string} id - unique key (e.g. eventName, eventType, customField1)
 * @property {string} label
 * @property {FieldType} type
 * @property {boolean} [required]
 * @property {string} [placeholder]
 * @property {ValidationConfig} [validation]
 * @property {{ value: string, label: string }[]} [options] - for dropdown/autocomplete
 * @property {boolean} [freeSolo] - for autocomplete
 * @property {string} [section] - section title for grouping
 * @property {string|number|boolean} [defaultValue]
 * @property {ColumnSpan} [columnSpan] - 1 = half (one column), 2 = full width (two columns). Default 1.
 * @property {number} [rows] - for textarea: number of visible rows (resizable). Default 4.
 */

/**
 * @typedef {Object} EventFormTemplate
 * @property {string} [id] - set when loaded from Firestore
 * @property {string} name - display name (e.g. "Conference", "Workshop")
 * @property {FormFieldDefinition[]} fields - in display order
 * @property {boolean} [isDefault]
 */

/** Fixed event field IDs that are stored at event document root (not in customFields). */
export const FIXED_EVENT_FIELD_IDS = [
  'name', 'description', 'startDate', 'endDate',
  'registrationStart', 'registrationEnd', 'location', 'status',
  'maxAttendees', 'registrationRequired', 'contactEmail', 'contactPhone',
  'eventType', 'tags'
];

/**
 * Core mandatory fields required for every event creation (Custom Event and template-based Create Event).
 * Event name + Event start/end + Registration start/end.
 */
export const CORE_REQUIRED_EVENT_FIELD_IDS = [
  'name',
  'startDate',
  'endDate',
  'registrationStart',
  'registrationEnd',
];

/** Field definitions for the core mandatory section (labels and types for rendering). */
export const CORE_REQUIRED_FIELD_DEFINITIONS = [
  { id: 'name', label: 'Event name', type: 'text', required: true },
  { id: 'startDate', label: 'Event start date & time', type: 'datetime', required: true },
  { id: 'endDate', label: 'Event end date & time', type: 'datetime', required: true },
  { id: 'registrationStart', label: 'Registration start date & time', type: 'datetime', required: true },
  { id: 'registrationEnd', label: 'Registration end date & time', type: 'datetime', required: true },
];

export const FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'textarea', label: 'Text area' },
  { value: 'number', label: 'Number' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'url', label: 'URL' },
  { value: 'date', label: 'Date' },
  { value: 'datetime', label: 'Date & time' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'autocomplete', label: 'Autocomplete' },
  { value: 'checkbox', label: 'Checkbox' },
];
