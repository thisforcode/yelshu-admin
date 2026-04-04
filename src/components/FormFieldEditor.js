import React from 'react';
import { FIELD_TYPES } from '../types/formDefinition';

export default function FormFieldEditor({ field, onChange }) {
  if (!field) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center px-4">
        <svg className="w-10 h-10 text-slate-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
        <p className="text-sm text-slate-400">Select a field to edit its properties</p>
      </div>
    );
  }

  const validation = field.validation || {};
  const options = field.options?.length ? field.options : [{ value: '', label: '' }];
  const hasOptions = field.type === 'dropdown' || field.type === 'autocomplete';

  const update = (part) => onChange({ ...field, ...part });
  const updateValidation = (key, value) => {
    const next = { ...validation, [key]: value === '' ? undefined : value };
    if (['minLength', 'maxLength', 'min', 'max'].includes(key)) next[key] = value === '' ? undefined : Number(value);
    update({ validation: next });
  };

  const setOptions = (next) => {
    const filtered = next.filter((o) => o.value !== '' || o.label !== '');
    update({ options: filtered.length ? filtered : undefined });
  };

  const updateOption = (idx, key, value) => {
    const next = options.slice();
    if (!next[idx]) next[idx] = { value: '', label: '' };
    next[idx] = { ...next[idx], [key]: value };
    setOptions(next);
  };

  const SectionTitle = ({ children }) => (
    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mt-3 mb-1 pt-3 border-t border-slate-100 first:border-t-0 first:mt-0">{children}</p>
  );

  return (
    <div className="space-y-3 p-1">
      <SectionTitle>Field Properties</SectionTitle>

      <div className="field-group">
        <label className="label">Type</label>
        <select value={field.type} onChange={(e) => update({ type: e.target.value })} className="input">
          {FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </select>
      </div>

      <div className="field-group">
        <label className="label">Field ID</label>
        <input value={field.id} onChange={(e) => update({ id: e.target.value.trim() || field.id })} placeholder="e.g. eventName" className="input font-mono text-sm" />
      </div>

      <div className="field-group">
        <label className="label">Label</label>
        <input value={field.label || ''} onChange={(e) => update({ label: e.target.value })} placeholder="Display label" className="input" />
      </div>

      <div className="field-group">
        <label className="label">Placeholder</label>
        <input value={field.placeholder || ''} onChange={(e) => update({ placeholder: e.target.value })} className="input" />
      </div>

      <div className="field-group">
        <label className="label">Section</label>
        <input value={field.section || ''} onChange={(e) => update({ section: e.target.value })} placeholder="e.g. Basic Information" className="input" />
      </div>

      <label className="flex items-center gap-2 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={!!field.required}
          onChange={(e) => update({ required: e.target.checked })}
          className="w-4 h-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
        />
        <span className="text-sm text-slate-700 font-medium">Required field</span>
      </label>

      <SectionTitle>Layout</SectionTitle>

      <div className="field-group">
        <label className="label">Column span</label>
        <select value={field.columnSpan ?? 1} onChange={(e) => update({ columnSpan: Number(e.target.value) })} className="input">
          <option value={1}>Half (1 column)</option>
          <option value={2}>Full width (2 columns)</option>
        </select>
        <p className="text-xs text-slate-400 mt-1">Half = one column, Full = spans both.</p>
      </div>

      {field.type === 'textarea' && (
        <div className="field-group">
          <label className="label">Rows</label>
          <input type="number" min={1} max={20} value={field.rows ?? 4}
            onChange={(e) => update({ rows: Math.max(1, parseInt(e.target.value, 10) || 4) })}
            className="input" />
          <p className="text-xs text-slate-400 mt-1">Visible rows (resizable in form)</p>
        </div>
      )}

      <SectionTitle>Validation</SectionTitle>

      <div className="grid grid-cols-2 gap-2">
        <div className="field-group">
          <label className="label">Min length</label>
          <input type="number" value={validation.minLength ?? ''} onChange={(e) => updateValidation('minLength', e.target.value)} className="input" placeholder="—" />
        </div>
        <div className="field-group">
          <label className="label">Max length</label>
          <input type="number" value={validation.maxLength ?? ''} onChange={(e) => updateValidation('maxLength', e.target.value)} className="input" placeholder="—" />
        </div>
        {field.type === 'number' && (
          <>
            <div className="field-group">
              <label className="label">Min</label>
              <input type="number" value={validation.min ?? ''} onChange={(e) => updateValidation('min', e.target.value)} className="input" />
            </div>
            <div className="field-group">
              <label className="label">Max</label>
              <input type="number" value={validation.max ?? ''} onChange={(e) => updateValidation('max', e.target.value)} className="input" />
            </div>
          </>
        )}
      </div>

      <div className="field-group">
        <label className="label">Pattern (regex)</label>
        <input value={validation.pattern || ''} onChange={(e) => updateValidation('pattern', e.target.value)} className="input font-mono text-sm" placeholder="^\d+$" />
      </div>
      <div className="field-group">
        <label className="label">Pattern error message</label>
        <input value={validation.patternMessage || ''} onChange={(e) => updateValidation('patternMessage', e.target.value)} className="input" />
      </div>

      {hasOptions && (
        <>
          <SectionTitle>Options</SectionTitle>

          {field.type === 'autocomplete' && (
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={!!field.freeSolo}
                onChange={(e) => update({ freeSolo: e.target.checked })}
                className="w-4 h-4 rounded border-slate-300 text-primary-600"
              />
              <span className="text-sm text-slate-700">Allow custom value (freeSolo)</span>
            </label>
          )}

          <div className="space-y-2">
            {options.map((opt, idx) => (
              <div key={idx} className="flex gap-2 items-center">
                <input value={opt.value ?? ''} onChange={(e) => updateOption(idx, 'value', e.target.value)} placeholder="Value" className="input text-sm flex-1" />
                <input value={opt.label ?? ''} onChange={(e) => updateOption(idx, 'label', e.target.value)} placeholder="Label" className="input text-sm flex-1" />
                <button type="button" onClick={() => setOptions(options.filter((_, i) => i !== idx))}
                  className="btn-icon text-red-400 hover:bg-red-50 hover:text-red-600 flex-shrink-0">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setOptions([...options, { value: '', label: '' }])}
            className="btn-secondary btn-sm w-full">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Option
          </button>
        </>
      )}
    </div>
  );
}
