/**
 * Validates form values against a form definition (fields array).
 * @param {Record<string, unknown>} values - keyed by field id
 * @param {import('../types/formDefinition').FormFieldDefinition[]} fields
 * @returns {{ valid: boolean, errors: Record<string, string> }}
 */
export function validateFormByDefinition(values, fields) {
  const errors = {};
  if (!Array.isArray(fields)) return { valid: true, errors };

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneRegex = /^[+]?[1-9][\d]{0,15}$/;
  const cleanPhone = (v) => String(v).replace(/[\s\-()]/g, '');

  for (const field of fields) {
    const id = field.id;
    const raw = values[id];
    const value = raw === undefined || raw === null ? '' : String(raw).trim();
    const isEmpty = value === '' && field.type !== 'checkbox';
    const boolVal = field.type === 'checkbox' ? !!raw : undefined;

    if (field.required) {
      if (field.type === 'checkbox') {
        // Checkbox required means must be true
        if (!boolVal) {
          errors[id] = field.label ? `${field.label} is required` : 'This field is required';
        }
      } else if (isEmpty) {
        errors[id] = field.label ? `${field.label} is required` : 'This field is required';
      }
    }

    if (errors[id]) continue; // skip further validation if already required error

    if (field.type === 'checkbox') continue;

    if (isEmpty && !field.required) continue;

    const v = value;
    const validation = field.validation || {};

    if (validation.minLength != null && v.length < validation.minLength) {
      errors[id] = validation.patternMessage || `Min length is ${validation.minLength}`;
    }
    if (validation.maxLength != null && v.length > validation.maxLength) {
      errors[id] = validation.patternMessage || `Max length is ${validation.maxLength}`;
    }
    if (validation.pattern) {
      try {
        const re = new RegExp(validation.pattern);
        if (!re.test(v)) {
          errors[id] = validation.patternMessage || 'Invalid format';
        }
      } catch (_) {
        // invalid regex, skip
      }
    }

    if (field.type === 'number') {
      const num = Number(v);
      if (v !== '' && isNaN(num)) {
        errors[id] = 'Must be a number';
      } else if (v !== '' && !isNaN(num)) {
        if (validation.min != null && num < validation.min) {
          errors[id] = validation.patternMessage || `Min value is ${validation.min}`;
        }
        if (validation.max != null && num > validation.max) {
          errors[id] = validation.patternMessage || `Max value is ${validation.max}`;
        }
      }
    }

    if (field.type === 'email' && v && !emailRegex.test(v)) {
      errors[id] = validation.patternMessage || 'Please enter a valid email address';
    }
    if (field.type === 'phone' && v && !phoneRegex.test(cleanPhone(v))) {
      errors[id] = validation.patternMessage || 'Please enter a valid phone number';
    }
    if (field.type === 'url' && v) {
      try {
        new URL(v);
      } catch (_) {
        errors[id] = validation.patternMessage || 'Please enter a valid URL';
      }
    }

    if (field.type === 'dropdown' || field.type === 'autocomplete') {
      const options = field.options || [];
      const optionValues = options.map((o) => (o && typeof o === 'object' && 'value' in o ? o.value : o));
      if (field.required && v && optionValues.length && !optionValues.includes(v) && !field.freeSolo) {
        errors[id] = 'Please select a valid option';
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
