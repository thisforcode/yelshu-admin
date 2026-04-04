import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTenant } from './TenantContext';
import { createEventService } from './services/EventService';
import { createEventFormTemplateService } from './services/EventFormTemplateService';
import DynamicEventForm from './components/DynamicEventForm';
import { validateFormByDefinition } from './utils/formDefinitionValidation';
import {
  getInitialValuesFromTemplate,
  getInitialValuesForCoreFields,
  validateCoreEventFields,
  getCustomFieldsFromTemplate,
  formValuesToEventPayload,
} from './utils/eventFormMapping';
import { CORE_REQUIRED_FIELD_DEFINITIONS } from './types/formDefinition';

export default function CustomEvent() {
  const navigate = useNavigate();
  const { tenantId } = useTenant();
  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [selectedTemplateId, setSelectedTemplateId] = useState('');
  const [formTemplate, setFormTemplate] = useState(null);
  const [formData, setFormData] = useState({});
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [generatedPublicUrl, setGeneratedPublicUrl] = useState('');
  const [generatePublicUrl, setGeneratePublicUrl] = useState(false);

  const service = useMemo(() => tenantId ? createEventFormTemplateService(tenantId) : null, [tenantId]);

  const loadTemplates = useCallback(async () => {
    if (!service) return;
    try {
      setTemplatesLoading(true);
      setTemplates(await service.getTemplates());
    } catch (err) { setError(err.message || 'Failed to load templates'); }
    finally { setTemplatesLoading(false); }
  }, [service]);

  useEffect(() => { if (tenantId) loadTemplates(); }, [tenantId, loadTemplates]);

  useEffect(() => {
    if (!selectedTemplateId || !templates.length) { setFormTemplate(null); setFormData({}); return; }
    const template = templates.find((t) => t.id === selectedTemplateId);
    if (template?.fields?.length) {
      setFormTemplate(template);
      const customFields = getCustomFieldsFromTemplate(template.fields);
      setFormData({ ...getInitialValuesForCoreFields(), ...getInitialValuesFromTemplate(customFields) });
      setErrors({});
    } else { setFormTemplate(null); setFormData({}); }
  }, [selectedTemplateId, templates]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formTemplate?.fields?.length) return;
    const customFields = getCustomFieldsFromTemplate(formTemplate.fields);
    const coreResult = validateCoreEventFields(formData);
    const customResult = validateFormByDefinition(formData, customFields);
    const mergedErrors = { ...coreResult.errors, ...customResult.errors };
    setErrors(mergedErrors);
    if (!coreResult.valid || !customResult.valid) return;
    setLoading(true); setError('');
    try {
      const svc = createEventService(tenantId);
      const allFields = [...CORE_REQUIRED_FIELD_DEFINITIONS, ...customFields];
      const eventData = formValuesToEventPayload(formData, allFields, formTemplate.id, { generatePublicUrl });
      if (!eventData.status) eventData.status = formData.status || 'active';
      eventData.registrationFormFields = customFields;
      const created = await svc.createEvent(eventData);
      if (generatePublicUrl && created?.id && eventData.publicRegistrationId) {
        try {
          const url = `${window.location.origin}/r/${tenantId}/${created.id}/${eventData.publicRegistrationId}`;
          setGeneratedPublicUrl(url);
          await navigator.clipboard.writeText(url);
        } catch {}
      }
      setSuccess(true);
      setTimeout(() => navigate('/events'), generatePublicUrl ? 5000 : 2000);
    } catch { setError('Failed to create event. Please try again.'); }
    finally { setLoading(false); }
  };

  const setField = (id, value) => {
    setFormData((prev) => ({ ...prev, [id]: value }));
    if (errors[id]) setErrors((prev) => ({ ...prev, [id]: '' }));
  };

  if (success) {
    return (
      <div className="flex w-full min-w-0 items-center justify-center px-4 py-12 sm:py-16">
        <div className="card w-full max-w-lg p-6 text-center sm:p-8">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
            <svg className="h-8 w-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="mb-2 text-2xl font-bold text-slate-900">Event Created!</h2>
          <p className="mb-4 text-slate-500">Your event has been created and is now available.</p>
          {generatedPublicUrl && (
            <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-4 text-left">
              <p className="mb-1 text-sm font-semibold text-slate-700">Public Registration Link</p>
              <p className="mb-3 text-xs text-slate-400">Copied to clipboard. Share this with attendees.</p>
              <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-stretch">
                <input type="text" readOnly value={generatedPublicUrl} className="input min-w-0 flex-1 py-1.5 text-xs" onFocus={(e) => e.target.select()} />
                <div className="flex shrink-0 gap-2 sm:items-stretch">
                  <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(generatedPublicUrl); } catch {} }} className="btn-secondary btn-sm flex-1 sm:flex-none">Copy</button>
                  <a href={generatedPublicUrl} target="_blank" rel="noreferrer" className="btn-secondary btn-sm flex-1 text-center no-underline sm:flex-none">Open</a>
                </div>
              </div>
            </div>
          )}
          <p className="mt-4 text-xs text-slate-400">Redirecting to events…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="page-title">Create Custom Event</h1>
          <p className="page-subtitle">Use a form template to create your event</p>
        </div>
        <button type="button" onClick={() => navigate('/events')} className="btn-secondary w-full shrink-0 justify-center sm:w-auto">
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back
        </button>
      </div>

      {error && (
        <div className="alert-error">
          <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Template selector */}
      {templatesLoading ? (
        <div className="card w-full p-8 text-center text-sm text-slate-400">Loading templates…</div>
      ) : templates.length === 0 ? (
        <div className="card w-full p-6 text-center sm:p-8">
          <p className="mb-4 text-slate-500">No form templates yet. Create one in Form Builder, then use it here.</p>
          <Link to="/form-builder" className="btn-primary inline-flex w-full justify-center sm:w-auto">Go to Form Builder</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="w-full min-w-0 space-y-5">
          {/* Template select */}
          <div className="card w-full min-w-0 p-4 sm:p-5">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Choose Template</h2>
            <select value={selectedTemplateId} onChange={(e) => setSelectedTemplateId(e.target.value)} className="input w-full max-w-none sm:max-w-md">
              <option value="">Select a template…</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name || 'Untitled'}{t.isDefault ? ' (Default)' : ''}</option>)}
            </select>
          </div>

          {formTemplate?.fields?.length > 0 && (
            <>
              {/* Core required fields */}
              <div className="card w-full min-w-0 p-4 sm:p-5">
                <h2 className="mb-1 text-sm font-semibold text-slate-900">Required Event Details</h2>
                <p className="mb-4 text-xs text-slate-400">Event name and all date fields are mandatory.</p>
                <div className="space-y-4">
                  <div className="field-group">
                    <label className="label">Event Name <span className="text-red-500">*</span></label>
                    <input type="text" value={formData.name ?? ''} onChange={(e) => setField('name', e.target.value)} placeholder="Enter event name" className={`input ${errors.name ? 'input-error' : ''}`} />
                    {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="field-group">
                      <label className="label">Start Date & Time <span className="text-red-500">*</span></label>
                      <input type="datetime-local" value={formData.startDate ?? ''} onChange={(e) => setField('startDate', e.target.value)} className={`input ${errors.startDate ? 'input-error' : ''}`} />
                      {errors.startDate && <p className="text-red-500 text-xs mt-1">{errors.startDate}</p>}
                    </div>
                    <div className="field-group">
                      <label className="label">End Date & Time <span className="text-red-500">*</span></label>
                      <input type="datetime-local" value={formData.endDate ?? ''} onChange={(e) => setField('endDate', e.target.value)} className={`input ${errors.endDate ? 'input-error' : ''}`} />
                      {errors.endDate && <p className="text-red-500 text-xs mt-1">{errors.endDate}</p>}
                    </div>
                    <div className="field-group">
                      <label className="label">Registration Start <span className="text-red-500">*</span></label>
                      <input type="datetime-local" value={formData.registrationStart ?? ''} onChange={(e) => setField('registrationStart', e.target.value)} className={`input ${errors.registrationStart ? 'input-error' : ''}`} />
                      {errors.registrationStart && <p className="text-red-500 text-xs mt-1">{errors.registrationStart}</p>}
                    </div>
                    <div className="field-group">
                      <label className="label">Registration End <span className="text-red-500">*</span></label>
                      <input type="datetime-local" value={formData.registrationEnd ?? ''} onChange={(e) => setField('registrationEnd', e.target.value)} className={`input ${errors.registrationEnd ? 'input-error' : ''}`} />
                      {errors.registrationEnd && <p className="text-red-500 text-xs mt-1">{errors.registrationEnd}</p>}
                    </div>
                  </div>
                </div>
              </div>

              {/* Custom fields */}
              {getCustomFieldsFromTemplate(formTemplate.fields).length > 0 && (
                <div className="card w-full min-w-0 p-4 sm:p-5">
                  <h2 className="mb-4 text-sm font-semibold text-slate-900">Additional Fields (from template)</h2>
                  <DynamicEventForm
                    formDefinition={getCustomFieldsFromTemplate(formTemplate.fields)}
                    values={formData}
                    onChange={(id, value) => setField(id, value)}
                    errors={errors}
                  />
                </div>
              )}

              {/* Settings */}
              <div className="card w-full min-w-0 p-4 sm:p-5">
                <h2 className="mb-4 text-sm font-semibold text-slate-900">Settings</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {!formTemplate.fields.some((f) => f.id === 'status') && (
                    <div className="field-group">
                      <label className="label">Status</label>
                      <select value={formData.status || 'active'} onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))} className="input w-full">
                        <option value="active">Active</option>
                        <option value="draft">Draft</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                  )}
                  <div className="field-group sm:col-span-2">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input type="checkbox" checked={generatePublicUrl} onChange={(e) => setGeneratePublicUrl(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-primary-600" />
                      <span className="min-w-0 text-sm font-medium text-slate-700">Generate Public Registration Link</span>
                    </label>
                    {generatePublicUrl && (
                      <div className="mt-2 rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-700">
                        A public registration URL will be generated and shown after creation.
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => navigate('/events')} disabled={loading} className="btn-secondary w-full sm:w-auto">Cancel</button>
                <button type="submit" disabled={loading} className="btn-primary w-full sm:w-auto">
                  {loading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Creating…
                    </>
                  ) : 'Create Event'}
                </button>
              </div>
            </>
          )}
        </form>
      )}
    </div>
  );
}
