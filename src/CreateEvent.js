import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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

const SectionTitle = ({ children }) => (
  <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider mb-4">{children}</h3>
);

const Field = ({ label, required, error, hint, children }) => (
  <div className="flex flex-col gap-1">
    {label && (
      <label className="label">
        {label}{required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
    )}
    {children}
    {hint && <p className="text-xs text-slate-400">{hint}</p>}
    {error && <p className="text-xs text-red-500 flex items-center gap-1"><span>⚠</span>{error}</p>}
  </div>
);

const CreateEvent = () => {
  const navigate = useNavigate();
  const { tenantId } = useTenant();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [generatedPublicUrl, setGeneratedPublicUrl] = useState('');
  const [formTemplate, setFormTemplate] = useState(null);
  const [templateLoading, setTemplateLoading] = useState(true);
  const [generatePublicUrl, setGeneratePublicUrl] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    startDate: '',
    endDate: '',
    registrationStart: '',
    registrationEnd: '',
    location: '',
    status: 'active',
    maxAttendees: '',
    registrationRequired: false,
    generatePublicUrl: false,
    contactEmail: '',
    contactPhone: '',
    eventType: 'conference',
    tags: ''
  });

  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!tenantId) return;
    const svc = createEventFormTemplateService(tenantId);
    svc.getDefaultTemplate()
      .then((t) => {
        if (t && t.fields && t.fields.length) {
          setFormTemplate(t);
          const customFields = getCustomFieldsFromTemplate(t.fields);
          setFormData({
            ...getInitialValuesForCoreFields(),
            ...getInitialValuesFromTemplate(customFields),
          });
        }
      })
      .catch(() => setFormTemplate(null))
      .finally(() => setTemplateLoading(false));
  }, [tenantId]);

  const eventTypes = [
    { value: 'conference', label: 'Conference' },
    { value: 'workshop', label: 'Workshop' },
    { value: 'seminar', label: 'Seminar' },
    { value: 'meetup', label: 'Meetup' },
    { value: 'webinar', label: 'Webinar' },
    { value: 'training', label: 'Training' },
    { value: 'networking', label: 'Networking' },
    { value: 'other', label: 'Other' }
  ];

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: '' }));
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.name.trim()) newErrors.name = 'Event name is required';
    if (!formData.description.trim()) newErrors.description = 'Event description is required';
    if (!formData.startDate) newErrors.startDate = 'Start date is required';
    if (formData.startDate && formData.endDate && new Date(formData.endDate) < new Date(formData.startDate)) {
      newErrors.endDate = 'End date cannot be before start date';
    }
    if (formData.registrationStart && formData.registrationEnd && new Date(formData.registrationEnd) < new Date(formData.registrationStart)) {
      newErrors.registrationEnd = 'Registration end cannot be before registration start';
    }
    if (formData.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.contactEmail)) {
      newErrors.contactEmail = 'Please enter a valid email address';
    }
    if (formData.contactPhone && !/^[+]?[1-9][\d]{0,15}$/.test(formData.contactPhone.replace(/[\s\-()]/g, ''))) {
      newErrors.contactPhone = 'Please enter a valid phone number';
    }
    if (formData.maxAttendees && (isNaN(formData.maxAttendees) || parseInt(formData.maxAttendees) < 1)) {
      newErrors.maxAttendees = 'Max attendees must be a positive number';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formTemplate && formTemplate.fields?.length) {
      const customFields = getCustomFieldsFromTemplate(formTemplate.fields);
      const coreResult = validateCoreEventFields(formData);
      const customResult = validateFormByDefinition(formData, customFields);
      setErrors({ ...coreResult.errors, ...customResult.errors });
      if (!coreResult.valid || !customResult.valid) return;
    } else if (!validateForm()) {
      return;
    }
    setLoading(true);
    setError('');
    try {
      const eventService = createEventService(tenantId);
      let eventData;
      if (formTemplate && formTemplate.fields?.length) {
        const customFields = getCustomFieldsFromTemplate(formTemplate.fields);
        const allFields = [...CORE_REQUIRED_FIELD_DEFINITIONS, ...customFields];
        eventData = formValuesToEventPayload(formData, allFields, formTemplate.id, { generatePublicUrl });
        if (!eventData.status) eventData.status = formData.status || 'active';
        eventData.registrationFormFields = customFields;
      } else {
        eventData = {
          ...formData,
          maxAttendees: formData.maxAttendees ? parseInt(formData.maxAttendees) : null,
          tags: formData.tags ? formData.tags.split(',').map(tag => tag.trim()).filter(tag => tag) : [],
          startDate: formData.startDate ? new Date(formData.startDate) : null,
          endDate: formData.endDate ? new Date(formData.endDate) : null,
          registrationStart: formData.registrationStart ? new Date(formData.registrationStart) : null,
          registrationEnd: formData.registrationEnd ? new Date(formData.registrationEnd) : null
        };
        delete eventData.generatePublicUrl;
        if (formData.generatePublicUrl) {
          const part = () => Math.random().toString(36).slice(2, 12);
          eventData.publicRegistrationId = (part() + part()).slice(0, 20);
        }
      }
      const created = await eventService.createEvent(eventData);
      const didGenerateUrl = formTemplate ? generatePublicUrl : formData.generatePublicUrl;
      if (didGenerateUrl && created?.id && eventData.publicRegistrationId) {
        try {
          const publicUrl = `${window.location.origin}/r/${tenantId}/${created.id}/${eventData.publicRegistrationId}`;
          setGeneratedPublicUrl(publicUrl);
          await navigator.clipboard.writeText(publicUrl);
        } catch (clipErr) {
          console.warn('Could not copy public URL to clipboard:', clipErr);
        }
      }
      setSuccess(true);
      setTimeout(() => navigate('/events'), (formTemplate ? generatePublicUrl : formData.generatePublicUrl) ? 5000 : 2000);
    } catch (err) {
      setError('Failed to create event. Please try again.');
      console.error('Error creating event:', err);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="flex w-full min-w-0 items-center justify-center px-4 py-12 sm:py-16">
        <div className="card w-full max-w-lg p-6 text-center sm:p-10">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
            <svg className="h-8 w-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="mb-2 text-xl font-bold text-slate-900">Event Created Successfully!</h2>
          <p className="mb-4 text-sm text-slate-500">Your event has been created and is now available.</p>
          {generatedPublicUrl && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
              <p className="mb-1 text-sm font-semibold text-slate-800">Public Registration Link</p>
              <p className="mb-3 text-xs text-slate-400">Copied to clipboard. Share this link with attendees.</p>
              <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-stretch">
                <input type="text" readOnly value={generatedPublicUrl} onFocus={(e) => e.target.select()}
                  className="input min-w-0 flex-1 text-xs" />
                <div className="flex shrink-0 gap-2 sm:items-stretch">
                  <button type="button" className="btn-secondary btn-sm flex-1 sm:flex-none"
                    onClick={async () => { try { await navigator.clipboard.writeText(generatedPublicUrl); } catch {} }}>
                    Copy
                  </button>
                  <a href={generatedPublicUrl} target="_blank" rel="noreferrer" className="btn-secondary btn-sm flex-1 text-center no-underline sm:flex-none">
                    Open
                  </a>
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
    <div className="w-full min-w-0 space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-3">
        <button type="button" onClick={() => navigate('/events')} className="btn-ghost btn-sm -ml-2 w-fit self-start">
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Events
        </button>
        <div className="min-w-0">
          <h1 className="page-title">Create New Event</h1>
          <p className="page-subtitle">Fill in the details below to publish your event</p>
        </div>
      </div>

      {error && (
        <div className="alert-error mb-6">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          {error}
        </div>
      )}

      {templateLoading ? (
        <div className="card w-full p-8 text-center sm:p-12">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
          <p className="text-sm text-slate-500">Loading form template…</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {formTemplate && formTemplate.fields?.length ? (
            <>
              {/* Core fields section */}
              <div className="card w-full min-w-0 p-4 sm:p-6">
                <SectionTitle>Required Event Details</SectionTitle>
                <p className="text-xs text-slate-400 mb-5">Event name and all date & time fields are mandatory.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <Field label="Event Name" required error={errors.name}>
                      <input type="text" value={formData.name ?? ''} placeholder="Enter event name"
                        onChange={(e) => { setFormData(p => ({ ...p, name: e.target.value })); if (errors.name) setErrors(p => ({ ...p, name: '' })); }}
                        className={`input ${errors.name ? 'input-error' : ''}`} />
                    </Field>
                  </div>
                  <Field label="Event Start Date & Time" required error={errors.startDate}>
                    <input type="datetime-local" value={formData.startDate ?? ''}
                      onChange={(e) => { setFormData(p => ({ ...p, startDate: e.target.value })); if (errors.startDate) setErrors(p => ({ ...p, startDate: '' })); }}
                      className={`input ${errors.startDate ? 'input-error' : ''}`} />
                  </Field>
                  <Field label="Event End Date & Time" required error={errors.endDate}>
                    <input type="datetime-local" value={formData.endDate ?? ''}
                      onChange={(e) => { setFormData(p => ({ ...p, endDate: e.target.value })); if (errors.endDate) setErrors(p => ({ ...p, endDate: '' })); }}
                      className={`input ${errors.endDate ? 'input-error' : ''}`} />
                  </Field>
                  <Field label="Registration Start" required error={errors.registrationStart}>
                    <input type="datetime-local" value={formData.registrationStart ?? ''}
                      onChange={(e) => { setFormData(p => ({ ...p, registrationStart: e.target.value })); if (errors.registrationStart) setErrors(p => ({ ...p, registrationStart: '' })); }}
                      className={`input ${errors.registrationStart ? 'input-error' : ''}`} />
                  </Field>
                  <Field label="Registration End" required error={errors.registrationEnd}>
                    <input type="datetime-local" value={formData.registrationEnd ?? ''}
                      onChange={(e) => { setFormData(p => ({ ...p, registrationEnd: e.target.value })); if (errors.registrationEnd) setErrors(p => ({ ...p, registrationEnd: '' })); }}
                      className={`input ${errors.registrationEnd ? 'input-error' : ''}`} />
                  </Field>
                </div>
              </div>

              {/* Custom fields from template */}
              {getCustomFieldsFromTemplate(formTemplate.fields).length > 0 && (
                <div className="card w-full min-w-0 p-4 sm:p-6">
                  <SectionTitle>Additional Fields</SectionTitle>
                  <DynamicEventForm
                    formDefinition={getCustomFieldsFromTemplate(formTemplate.fields)}
                    values={formData}
                    onChange={(id, value) => { setFormData(p => ({ ...p, [id]: value })); if (errors[id]) setErrors(p => ({ ...p, [id]: '' })); }}
                    errors={errors}
                  />
                </div>
              )}

              {/* Settings */}
              <div className="card w-full min-w-0 p-4 sm:p-6">
                <SectionTitle>Settings</SectionTitle>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {!formTemplate.fields.some((f) => f.id === 'status') && (
                    <Field label="Status">
                      <select value={formData.status || 'active'} onChange={(e) => setFormData(p => ({ ...p, status: e.target.value }))} className="input w-full">
                        <option value="active">Active</option>
                        <option value="draft">Draft</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </Field>
                  )}
                  <div className="flex min-w-0 flex-col gap-2 sm:col-span-2">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input type="checkbox" id="generatePublicUrl" checked={generatePublicUrl}
                        onChange={(e) => setGeneratePublicUrl(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                      <span className="min-w-0 text-sm font-medium text-slate-700">Generate Public Registration Link</span>
                    </label>
                    <p className="pl-7 text-xs text-slate-400">A shareable registration URL will be created for this event.</p>
                    {generatePublicUrl && (
                      <div className="ml-0 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700 sm:ml-7">
                        The link will appear on the success screen after creating the event.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Basic Information */}
              <div className="card w-full min-w-0 p-4 sm:p-6">
                <SectionTitle>Basic Information</SectionTitle>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Event Name" required error={errors.name}>
                    <input type="text" name="name" value={formData.name} onChange={handleInputChange}
                      placeholder="Enter event name" className={`input ${errors.name ? 'input-error' : ''}`} />
                  </Field>
                  <Field label="Event Type">
                    <select name="eventType" value={formData.eventType} onChange={handleInputChange} className="input">
                      {eventTypes.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Description" required error={errors.description}>
                      <textarea name="description" value={formData.description} onChange={handleInputChange}
                        placeholder="Describe your event…" rows={4}
                        className={`input resize-none ${errors.description ? 'input-error' : ''}`} />
                    </Field>
                  </div>
                </div>
              </div>

              {/* Date & Time */}
              <div className="card w-full min-w-0 p-4 sm:p-6">
                <SectionTitle>Date & Time</SectionTitle>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Start Date & Time" required error={errors.startDate}>
                    <input type="datetime-local" name="startDate" value={formData.startDate} onChange={handleInputChange}
                      className={`input ${errors.startDate ? 'input-error' : ''}`} />
                  </Field>
                  <Field label="End Date & Time" error={errors.endDate}>
                    <input type="datetime-local" name="endDate" value={formData.endDate} onChange={handleInputChange}
                      className={`input ${errors.endDate ? 'input-error' : ''}`} />
                  </Field>
                  <Field label="Registration Start (optional)" error={errors.registrationStart}>
                    <input type="datetime-local" name="registrationStart" value={formData.registrationStart} onChange={handleInputChange}
                      className={`input ${errors.registrationStart ? 'input-error' : ''}`} />
                  </Field>
                  <Field label="Registration End (optional)" error={errors.registrationEnd}>
                    <input type="datetime-local" name="registrationEnd" value={formData.registrationEnd} onChange={handleInputChange}
                      className={`input ${errors.registrationEnd ? 'input-error' : ''}`} />
                  </Field>
                </div>
              </div>

              {/* Location & Details */}
              <div className="card w-full min-w-0 p-4 sm:p-6">
                <SectionTitle>Location & Details</SectionTitle>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Location">
                    <input type="text" name="location" value={formData.location} onChange={handleInputChange}
                      placeholder="Event location or meeting link" className="input" />
                  </Field>
                  <Field label="Max Attendees" error={errors.maxAttendees}>
                    <input type="number" name="maxAttendees" value={formData.maxAttendees} onChange={handleInputChange}
                      placeholder="Leave empty for unlimited" min="1"
                      className={`input ${errors.maxAttendees ? 'input-error' : ''}`} />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Tags" hint="Separate multiple tags with commas">
                      <input type="text" name="tags" value={formData.tags} onChange={handleInputChange}
                        placeholder="e.g. networking, tech, outdoor" className="input" />
                    </Field>
                  </div>
                </div>
              </div>

              {/* Contact Information */}
              <div className="card w-full min-w-0 p-4 sm:p-6">
                <SectionTitle>Contact Information</SectionTitle>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Contact Email" error={errors.contactEmail}>
                    <input type="email" name="contactEmail" value={formData.contactEmail} onChange={handleInputChange}
                      placeholder="contact@example.com" className={`input ${errors.contactEmail ? 'input-error' : ''}`} />
                  </Field>
                  <Field label="Contact Phone" error={errors.contactPhone}>
                    <input type="tel" name="contactPhone" value={formData.contactPhone} onChange={handleInputChange}
                      placeholder="+1 (555) 123-4567" className={`input ${errors.contactPhone ? 'input-error' : ''}`} />
                  </Field>
                </div>
              </div>

              {/* Settings */}
              <div className="card w-full min-w-0 p-4 sm:p-6">
                <SectionTitle>Settings</SectionTitle>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Status">
                    <select name="status" value={formData.status} onChange={handleInputChange} className="input w-full">
                      <option value="active">Active</option>
                      <option value="draft">Draft</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </Field>
                  <div className="flex flex-col gap-2 pt-1">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input type="checkbox" name="registrationRequired" checked={formData.registrationRequired} onChange={handleInputChange}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                      <span className="min-w-0 text-sm font-medium text-slate-700">Registration Required</span>
                    </label>
                  </div>
                </div>
                <div className="mt-4 flex flex-col gap-2">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input type="checkbox" name="generatePublicUrl" checked={formData.generatePublicUrl} onChange={handleInputChange}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                    <span className="min-w-0 text-sm font-medium text-slate-700">Generate Public Registration Link</span>
                  </label>
                  <p className="pl-7 text-xs text-slate-400">A shareable registration URL will be created for this event.</p>
                  {formData.generatePublicUrl && (
                    <div className="ml-0 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-700 sm:ml-7">
                      The link will appear on the success screen after creating the event.
                    </div>
                  )}
                </div>
              </div>
            </>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse gap-3 pb-8 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => navigate('/events')} className="btn-secondary w-full sm:w-auto" disabled={loading}>Cancel</button>
            <button type="submit" className="btn-primary w-full sm:w-auto" disabled={loading}>
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Creating…
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Create Event
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default CreateEvent;
