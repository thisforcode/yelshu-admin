import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTenant } from './TenantContext';
import { createEventService } from './services/EventService';
import { createEventFormTemplateService } from './services/EventFormTemplateService';
import DynamicEventForm from './components/DynamicEventForm';
import { validateFormByDefinition } from './utils/formDefinitionValidation';
import { eventToFormValues, formValuesToEventPayload } from './utils/eventFormMapping';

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

const EditEvent = () => {
  const navigate = useNavigate();
  const { tenantId } = useTenant();
  const { eventId } = useParams();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [formTemplate, setFormTemplate] = useState(null);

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
    contactEmail: '',
    contactPhone: '',
    eventType: 'conference',
    tags: ''
  });

  const [errors, setErrors] = useState({});
  const [publicLink, setPublicLink] = useState('');
  const [hasPublicLink, setHasPublicLink] = useState(false);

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

  const toLocalInput = useCallback((date) => {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
  }, []);

  const legacyEventToFormData = useCallback((evt) => ({
    name: evt.name || '',
    description: evt.description || '',
    startDate: evt.startDate ? (evt.startDate.toDate ? toLocalInput(evt.startDate.toDate()) : toLocalInput(new Date(evt.startDate))) : '',
    endDate: evt.endDate ? (evt.endDate.toDate ? toLocalInput(evt.endDate.toDate()) : toLocalInput(new Date(evt.endDate))) : '',
    registrationStart: evt.registrationStart ? (evt.registrationStart.toDate ? toLocalInput(evt.registrationStart.toDate()) : toLocalInput(new Date(evt.registrationStart))) : '',
    registrationEnd: evt.registrationEnd ? (evt.registrationEnd.toDate ? toLocalInput(evt.registrationEnd.toDate()) : toLocalInput(new Date(evt.registrationEnd))) : '',
    location: evt.location || '',
    status: evt.status || 'active',
    maxAttendees: evt.maxAttendees ?? '',
    registrationRequired: !!evt.registrationRequired,
    contactEmail: evt.contactEmail || '',
    contactPhone: evt.contactPhone || '',
    eventType: evt.eventType || 'conference',
    tags: Array.isArray(evt.tags) ? evt.tags.join(', ') : (evt.tags || '')
  }), [toLocalInput]);

  useEffect(() => {
    const loadEvent = async () => {
      try {
        const service = createEventService(tenantId);
        const evt = await service.getEvent(eventId);
        if (evt.formTemplateId && tenantId) {
          try {
            const templateSvc = createEventFormTemplateService(tenantId);
            const template = await templateSvc.getTemplate(evt.formTemplateId);
            if (template && template.fields?.length) {
              setFormTemplate(template);
              setFormData(eventToFormValues(evt, template.fields));
            } else {
              setFormTemplate(null);
              setFormData(legacyEventToFormData(evt));
            }
          } catch (_) {
            setFormTemplate(null);
            setFormData(legacyEventToFormData(evt));
          }
        } else {
          setFormTemplate(null);
          setFormData(legacyEventToFormData(evt));
        }
        if (evt.publicRegistrationId) {
          setHasPublicLink(true);
          setPublicLink(`${window.location.origin}/r/${tenantId}/${eventId}/${evt.publicRegistrationId}`);
        } else {
          setHasPublicLink(false);
          setPublicLink('');
        }
        setError('');
      } catch (err) {
        console.error(err);
        setError('Failed to load event');
      } finally {
        setLoading(false);
      }
    };
    if (tenantId && eventId) loadEvent();
  }, [tenantId, eventId, legacyEventToFormData]);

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
    if (formData.contactPhone && !/^[+]?([0-9\s\-()]){7,16}$/.test(formData.contactPhone)) {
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
      const { valid, errors: defErrors } = validateFormByDefinition(formData, formTemplate.fields);
      setErrors(defErrors);
      if (!valid) return;
    } else if (!validateForm()) return;

    setSaving(true);
    setError('');
    try {
      const service = createEventService(tenantId);
      let updates;
      if (formTemplate && formTemplate.fields?.length) {
        updates = formValuesToEventPayload(formData, formTemplate.fields, formTemplate.id);
        if (!updates.status) updates.status = formData.status || 'active';
      } else {
        updates = {
          ...formData,
          maxAttendees: formData.maxAttendees ? parseInt(formData.maxAttendees) : null,
          tags: formData.tags ? formData.tags.split(',').map(t => t.trim()).filter(Boolean) : [],
          startDate: formData.startDate ? new Date(formData.startDate) : null,
          endDate: formData.endDate ? new Date(formData.endDate) : null,
          registrationStart: formData.registrationStart ? new Date(formData.registrationStart) : null,
          registrationEnd: formData.registrationEnd ? new Date(formData.registrationEnd) : null
        };
      }
      await service.updateEvent(eventId, updates);
      setSuccess(true);
      setTimeout(() => navigate('/events'), 1400);
    } catch (err) {
      console.error(err);
      setError('Failed to update event. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublicLink = async (enable) => {
    try {
      const service = createEventService(tenantId);
      if (enable) {
        const part = () => Math.random().toString(36).slice(2, 12);
        const token = (part() + part()).slice(0, 20);
        await service.updateEvent(eventId, { publicRegistrationId: token });
        const url = `${window.location.origin}/r/${tenantId}/${eventId}/${token}`;
        setHasPublicLink(true);
        setPublicLink(url);
        try { await navigator.clipboard.writeText(url); } catch {}
      } else {
        await service.updateEvent(eventId, { publicRegistrationId: null });
        setHasPublicLink(false);
        setPublicLink('');
      }
    } catch (err) {
      console.error('Failed to toggle public link', err);
      setError('Failed to update public link setting');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-500">Loading event…</p>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="card p-10 text-center max-w-md w-full">
          <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Event Updated Successfully!</h2>
          <p className="text-slate-500 text-sm">Your changes have been saved. Redirecting…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      {/* Page header */}
      <div className="page-header">
        <div>
          <button type="button" onClick={() => navigate('/events')} className="btn-ghost btn-sm mb-3 -ml-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Events
          </button>
          <h1 className="page-title">Edit Event</h1>
          <p className="page-subtitle">Modify your event details and save changes</p>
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

      <form onSubmit={handleSubmit} className="space-y-6">
        {formTemplate && formTemplate.fields?.length ? (
          <>
            <div className="card p-6">
              <SectionTitle>Event Details</SectionTitle>
              <DynamicEventForm
                formDefinition={formTemplate.fields}
                values={formData}
                onChange={(id, value) => { setFormData(p => ({ ...p, [id]: value })); if (errors[id]) setErrors(p => ({ ...p, [id]: '' })); }}
                errors={errors}
              />
            </div>

            <div className="card p-6">
              <SectionTitle>Settings</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {!formTemplate.fields.some((f) => f.id === 'status') && (
                  <Field label="Status">
                    <select value={formData.status || 'active'} onChange={(e) => setFormData(p => ({ ...p, status: e.target.value }))} className="input">
                      <option value="active">Active</option>
                      <option value="draft">Draft</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </Field>
                )}
                <div className="flex flex-col gap-2">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" id="enablePublicLink" checked={hasPublicLink} onChange={(e) => togglePublicLink(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                    <span className="text-sm font-medium text-slate-700">Enable Public Registration Link</span>
                  </label>
                  {!hasPublicLink && <p className="text-xs text-slate-400 ml-7">Check to generate a public registration URL.</p>}
                  {hasPublicLink && (
                    <div className="ml-7 bg-slate-50 border border-slate-200 rounded-xl p-3">
                      <p className="text-xs font-semibold text-slate-700 mb-2">Public Registration Link</p>
                      <div className="flex gap-2">
                        <input type="text" readOnly value={publicLink} onFocus={(e) => e.target.select()} className="input flex-1 text-xs" />
                        <button type="button" className="btn-secondary btn-sm"
                          onClick={async () => { try { await navigator.clipboard.writeText(publicLink); } catch {} }}>Copy</button>
                        <a href={publicLink} target="_blank" rel="noreferrer" className="btn-secondary btn-sm" style={{ textDecoration: 'none' }}>Open</a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Basic Information */}
            <div className="card p-6">
              <SectionTitle>Basic Information</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div className="card p-6">
              <SectionTitle>Date & Time</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div className="card p-6">
              <SectionTitle>Location & Details</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div className="card p-6">
              <SectionTitle>Contact Information</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div className="card p-6">
              <SectionTitle>Settings</SectionTitle>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Status">
                  <select name="status" value={formData.status} onChange={handleInputChange} className="input">
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </Field>
                <div className="flex flex-col gap-2 pt-1">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input type="checkbox" name="registrationRequired" checked={formData.registrationRequired} onChange={handleInputChange}
                      className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                    <span className="text-sm font-medium text-slate-700">Registration Required</span>
                  </label>
                </div>
              </div>
              <div className="mt-4 flex flex-col gap-2">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" id="enablePublicLink" checked={hasPublicLink} onChange={(e) => togglePublicLink(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500" />
                  <span className="text-sm font-medium text-slate-700">Enable Public Registration Link</span>
                </label>
                {!hasPublicLink && <p className="text-xs text-slate-400 ml-7">Check to generate a public registration URL.</p>}
                {hasPublicLink && (
                  <div className="ml-7 bg-slate-50 border border-slate-200 rounded-xl p-3">
                    <p className="text-xs font-semibold text-slate-700 mb-2">Public Registration Link</p>
                    <div className="flex gap-2">
                      <input type="text" readOnly value={publicLink} onFocus={(e) => e.target.select()} className="input flex-1 text-xs" />
                      <button type="button" className="btn-secondary btn-sm"
                        onClick={async () => { try { await navigator.clipboard.writeText(publicLink); } catch {} }}>Copy</button>
                      <a href={publicLink} target="_blank" rel="noreferrer" className="btn-secondary btn-sm" style={{ textDecoration: 'none' }}>Open</a>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pb-8">
          <button type="button" onClick={() => navigate('/events')} className="btn-secondary" disabled={saving}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
                Save Changes
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default EditEvent;
