import React from 'react';

/**
 * Renders a form from a list of field definitions (no MUI dependency).
 */
export default function DynamicEventForm({ formDefinition, values, onChange, errors = {} }) {
  const fields = Array.isArray(formDefinition) ? formDefinition : [];

  const getValue = (id) => {
    const v = values[id];
    if (v === undefined || v === null) return '';
    if (typeof v === 'object' && typeof v.toDate === 'function') return v.toDate();
    return v;
  };

  const handleChange = (id, field) => (e) => {
    const target = e && e.target;
    let value;
    if (field.type === 'checkbox') value = target ? target.checked : !!values[id];
    else if (target) value = target.value;
    else value = e;
    onChange(id, value);
  };

  // Build sections
  const sections = [];
  let currentSection = null;
  let sectionFields = [];
  const flush = () => { if (sectionFields.length) { sections.push({ title: currentSection, fields: sectionFields }); sectionFields = []; } };
  for (const field of fields) {
    const sec = field.section || '';
    if (sec !== currentSection) { flush(); currentSection = sec; }
    sectionFields.push(field);
  }
  flush();

  const renderField = (field) => {
    const id = field.id;
    const value = getValue(id);
    const err = errors[id];
    const required = !!field.required;
    const label = field.label || id;
    const placeholder = field.placeholder || '';
    const isFullWidth = field.type === 'textarea' || field.columnSpan === 2;

    const Label = () => (
      <label htmlFor={id} className="label">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
    );

    const ErrorMsg = () => err ? <p className="text-red-500 text-xs mt-1">{err}</p> : null;

    const wrapClass = `field-group ${isFullWidth ? 'col-span-2' : ''}`;

    if (field.type === 'checkbox') {
      return (
        <div key={id} className={`flex items-center gap-2 ${isFullWidth ? 'col-span-2' : ''}`}>
          <input
            type="checkbox"
            id={id}
            checked={!!values[id]}
            onChange={handleChange(id, field)}
            className="w-4 h-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
          />
          <label htmlFor={id} className="text-sm font-medium text-slate-700">{label}</label>
          <ErrorMsg />
        </div>
      );
    }

    if (field.type === 'dropdown') {
      const options = field.options || [];
      return (
        <div key={id} className={wrapClass}>
          <Label />
          <select id={id} value={value} onChange={handleChange(id, field)} className={`input ${err ? 'input-error' : ''}`}>
            <option value="">Select…</option>
            {options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label ?? opt.value}</option>)}
          </select>
          <ErrorMsg />
        </div>
      );
    }

    if (field.type === 'autocomplete') {
      const options = field.options || [];
      const freeSolo = !!field.freeSolo;
      return (
        <div key={id} className={wrapClass}>
          <Label />
          {freeSolo ? (
            <input type="text" id={id} value={value} onChange={handleChange(id, field)} placeholder={placeholder} list={`${id}-list`} className={`input ${err ? 'input-error' : ''}`} />
          ) : (
            <select id={id} value={value} onChange={handleChange(id, field)} className={`input ${err ? 'input-error' : ''}`}>
              <option value="">Select…</option>
              {options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label ?? opt.value}</option>)}
            </select>
          )}
          {freeSolo && <datalist id={`${id}-list`}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</datalist>}
          <ErrorMsg />
        </div>
      );
    }

    if (field.type === 'textarea') {
      const rows = typeof field.rows === 'number' && field.rows >= 1 ? field.rows : 4;
      return (
        <div key={id} className={wrapClass}>
          <Label />
          <textarea id={id} value={value} onChange={handleChange(id, field)} placeholder={placeholder} rows={rows}
            className={`input resize-y ${err ? 'input-error' : ''}`} />
          <ErrorMsg />
        </div>
      );
    }

    if (field.type === 'date') {
      const dateVal = value instanceof Date ? value.toISOString().slice(0, 10) : (value || '');
      return (
        <div key={id} className={wrapClass}>
          <Label />
          <input type="date" id={id} value={dateVal} onChange={handleChange(id, field)} className={`input ${err ? 'input-error' : ''}`} />
          <ErrorMsg />
        </div>
      );
    }

    if (field.type === 'datetime') {
      let dtVal = '';
      if (value) {
        const d = value instanceof Date ? value : new Date(value);
        if (!isNaN(d.getTime())) {
          dtVal = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
        }
      }
      return (
        <div key={id} className={wrapClass}>
          <Label />
          <input type="datetime-local" id={id} value={dtVal} onChange={handleChange(id, field)} className={`input ${err ? 'input-error' : ''}`} />
          <ErrorMsg />
        </div>
      );
    }

    const inputType = { email: 'email', phone: 'tel', number: 'number', url: 'url' }[field.type] || 'text';
    return (
      <div key={id} className={wrapClass}>
        <Label />
        <input type={inputType} id={id} value={value} onChange={handleChange(id, field)} placeholder={placeholder}
          className={`input ${err ? 'input-error' : ''}`} />
        <ErrorMsg />
      </div>
    );
  };

  const renderSectionFields = (secFields) => {
    const rows = [];
    let pair = [];
    for (const f of secFields) {
      const fullRow = f.type === 'textarea' || f.columnSpan === 2;
      if (fullRow) {
        if (pair.length) { rows.push(pair.slice()); pair = []; }
        rows.push([f]);
      } else {
        pair.push(f);
        if (pair.length === 2) { rows.push(pair.slice()); pair = []; }
      }
    }
    if (pair.length) rows.push(pair.slice());
    return rows;
  };

  return (
    <div className="space-y-5">
      {sections.map((sec, idx) => (
        <div key={idx}>
          {sec.title && (
            <h3 className="text-sm font-semibold text-slate-700 mb-3 pb-2 border-b border-slate-100">{sec.title}</h3>
          )}
          <div className="space-y-3">
            {renderSectionFields(sec.fields).map((rowFields, ri) => (
              <div key={ri} className={`grid gap-4 ${rowFields.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                {rowFields.map((f) => renderField(f))}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
