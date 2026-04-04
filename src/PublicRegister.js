import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getDoc, doc } from 'firebase/firestore';
import { db } from './firebase';
import { createTenantDataService } from './services/TenantDataService';
import DynamicEventForm from './components/DynamicEventForm';
import { validateFormByDefinition } from './utils/formDefinitionValidation';
import { getInitialValuesFromTemplate } from './utils/eventFormMapping';
import logoImg from './assets/logo.jpeg';

function CountdownBox({ value, label }) {
  return (
    <div className="flex flex-col items-center">
      <span className="text-3xl font-bold text-white tabular-nums">{String(value).padStart(2, '0')}</span>
      <span className="text-xs text-white/60 uppercase tracking-wider mt-1">{label}</span>
    </div>
  );
}

function CountdownSep() {
  return <span className="text-2xl font-bold text-white/40 pb-4">:</span>;
}

export default function PublicRegister() {
  const { tenantId, eventId, token } = useParams();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [registrationMessage, setRegistrationMessage] = useState('');
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [regBeforeStart, setRegBeforeStart] = useState(false);
  const [regAfterEnd, setRegAfterEnd] = useState(false);
  const [regStartAt, setRegStartAt] = useState(null);
  const [regEndAt, setRegEndAt] = useState(null);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [closeCountdown, setCloseCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  const [form, setForm] = useState({ name: '', email: '', mobile: '', verificationCode: '' });
  const [customFieldErrors, setCustomFieldErrors] = useState({});
  const [registering, setRegistering] = useState(false);

  useEffect(() => {
    const fetchEvent = async () => {
      try {
        setLoading(true);
        const eventRef = doc(db, `tenants/${tenantId}/events`, eventId);
        const snap = await getDoc(eventRef);
        if (!snap.exists()) { setError('Event not found'); setLoading(false); return; }
        const data = { id: snap.id, ...snap.data() };
        if (!data.publicRegistrationId || data.publicRegistrationId !== token) {
          setError('Invalid or expired registration link'); setLoading(false); return;
        }
        setEvent(data);
        if (data.registrationFormFields?.length) {
          setForm(prev => ({ ...prev, ...getInitialValuesFromTemplate(data.registrationFormFields) }));
        }
        const now = new Date();
        const regStart = data.registrationStart ? new Date(data.registrationStart.seconds ? data.registrationStart.seconds * 1000 : data.registrationStart) : null;
        const regEnd = data.registrationEnd ? new Date(data.registrationEnd.seconds ? data.registrationEnd.seconds * 1000 : data.registrationEnd) : null;
        setRegEndAt(regEnd);
        setRegStartAt(regStart);
        if (regStart && now < regStart) {
          setRegistrationOpen(false); setRegBeforeStart(true); setRegAfterEnd(false);
          setRegistrationMessage(`Registration opens on ${regStart.toLocaleString()}`);
        } else if (regEnd && now > regEnd) {
          setRegistrationOpen(false); setRegBeforeStart(false); setRegAfterEnd(true); setRegStartAt(null);
          setRegistrationMessage('Registration has ended. Sorry, you can no longer register for this event.');
        } else {
          setRegistrationOpen(true); setRegBeforeStart(false); setRegAfterEnd(false); setRegStartAt(null); setRegistrationMessage('');
        }
      } catch (err) {
        console.error(err); setError('Failed to load event');
      } finally {
        setLoading(false);
      }
    };
    if (tenantId && eventId && token) fetchEvent();
  }, [tenantId, eventId, token]);

  useEffect(() => {
    if (!regBeforeStart || !regStartAt) return;
    const tick = () => {
      const now = new Date();
      let diff = Math.max(0, regStartAt.getTime() - now.getTime());
      const days = Math.floor(diff / 86400000); diff -= days * 86400000;
      const hours = Math.floor(diff / 3600000); diff -= hours * 3600000;
      const minutes = Math.floor(diff / 60000); diff -= minutes * 60000;
      const seconds = Math.floor(diff / 1000);
      setCountdown({ days, hours, minutes, seconds });
      if (regStartAt.getTime() <= now.getTime()) { setRegistrationOpen(true); setRegBeforeStart(false); setRegistrationMessage(''); }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [regBeforeStart, regStartAt]);

  useEffect(() => {
    if (!registrationOpen || !regEndAt) return;
    const tick = () => {
      const now = new Date();
      let diff = Math.max(0, regEndAt.getTime() - now.getTime());
      const days = Math.floor(diff / 86400000); diff -= days * 86400000;
      const hours = Math.floor(diff / 3600000); diff -= hours * 3600000;
      const minutes = Math.floor(diff / 60000); diff -= minutes * 60000;
      const seconds = Math.floor(diff / 1000);
      setCloseCountdown({ days, hours, minutes, seconds });
      if (regEndAt.getTime() <= now.getTime()) {
        setRegistrationOpen(false); setRegAfterEnd(true); setRegBeforeStart(false);
        setRegistrationMessage('Registration has ended. Sorry, you can no longer register for this event.');
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [registrationOpen, regEndAt]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
    setError('');
  };

  const validateForm = () => {
    if (!form.name.trim()) return 'Name is required';
    if (!form.email.trim()) return 'Email is required';
    if (!form.mobile.trim()) return 'Mobile number is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return 'Enter a valid email address';
    const mobileDigits = form.mobile.replace(/[^0-9]/g, '');
    if (mobileDigits.length < 7 || mobileDigits.length > 15) return 'Enter a valid mobile number (7-15 digits)';
    if (event?.registrationFormFields?.length) {
      const { valid, errors: customErrors } = validateFormByDefinition(form, event.registrationFormFields);
      setCustomFieldErrors(customErrors);
      if (!valid) { const firstKey = Object.keys(customErrors)[0]; return customErrors[firstKey] || 'Please complete all required fields.'; }
    } else {
      setCustomFieldErrors({});
    }
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validateForm();
    if (validationError) { setError(validationError); return; }
    setError('');
    setRegistering(true);
    try {
      const tenantService = createTenantDataService(tenantId);
      const emailExists = await tenantService.checkEmailExists(form.email, eventId);
      if (emailExists) { setError('This email address has already been registered'); setRegistering(false); return; }
      const phoneExists = await tenantService.checkPhoneExists(form.mobile, eventId);
      if (phoneExists) { setError('This mobile number has already been registered'); setRegistering(false); return; }
      const userData = {
        name: form.name.trim(), email: form.email.trim(), mobile: form.mobile.trim(),
        status: 1, eventId, 'event-id': eventId,
        createdFromPublicLink: true, registrationDate: new Date().toISOString()
      };
      if (event?.registrationFormFields?.length) {
        userData.customFields = {};
        for (const f of event.registrationFormFields) {
          const v = form[f.id];
          if (v !== undefined && v !== null) userData.customFields[f.id] = v;
        }
      }
      await tenantService.createUser(userData);
      setSuccess(true);
    } catch (err) {
      console.error('Error registering user:', err);
      setError('Registration failed. Please try again.');
    } finally {
      setRegistering(false);
    }
  };

  // ── Wrappers ──
  const PageShell = ({ children }) => (
    <div className="min-h-screen bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );

  const Card = ({ children, className = '' }) => (
    <div className={`bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl shadow-2xl overflow-hidden ${className}`}>
      {children}
    </div>
  );

  if (loading) {
    return (
      <PageShell>
        <div className="text-center py-12">
          <div className="w-10 h-10 border-4 border-white/20 border-t-white rounded-full animate-spin mx-auto mb-4" />
          <p className="text-white/60 text-sm">Loading event details…</p>
        </div>
      </PageShell>
    );
  }

  if (error && !event) {
    return (
      <PageShell>
        <Card>
          <div className="p-8 text-center">
            <img src={logoImg} alt="Logo" className="w-12 h-12 rounded-xl object-cover mx-auto mb-4 border-2 border-white/20" />
            <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Event Not Found</h2>
            <p className="text-white/60 text-sm mb-6">{error}</p>
            <Link to="/" className="inline-flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 text-white text-sm font-medium rounded-lg transition-colors">
              Go Home
            </Link>
          </div>
        </Card>
      </PageShell>
    );
  }

  if (success) {
    return (
      <PageShell>
        <Card>
          <div className="p-8 text-center">
            <img src={logoImg} alt="Logo" className="w-12 h-12 rounded-xl object-cover mx-auto mb-6 border-2 border-white/20" />
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 flex items-center justify-center mx-auto mb-4">
              <svg className="w-8 h-8 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">You're Registered!</h2>
            <p className="text-white/70 text-sm">Thank you for registering for <strong className="text-white">{event?.name}</strong>.</p>
            <p className="text-white/50 text-xs mt-2">Your registration is confirmed. See you at the event!</p>
          </div>
        </Card>
      </PageShell>
    );
  }

  if (!registrationOpen && regBeforeStart) {
    return (
      <PageShell>
        <Card>
          <div className="p-8 text-center">
            <img src={logoImg} alt="Logo" className="w-12 h-12 rounded-xl object-cover mx-auto mb-4 border-2 border-white/20" />
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold mb-4">
              {event?.name || 'Upcoming Event'}
            </span>
            <h2 className="text-2xl font-bold text-white mb-6">Registration Opens In</h2>
            <div className="flex items-end justify-center gap-3 mb-6">
              <CountdownBox value={countdown.days} label="Days" />
              <CountdownSep />
              <CountdownBox value={countdown.hours} label="Hours" />
              <CountdownSep />
              <CountdownBox value={countdown.minutes} label="Min" />
              <CountdownSep />
              <CountdownBox value={countdown.seconds} label="Sec" />
            </div>
            {(regStartAt || regEndAt) && (
              <div className="text-xs text-white/40 space-y-1">
                {regStartAt && <p>Opens: {regStartAt.toLocaleString()}</p>}
                {regEndAt && <p>Closes: {regEndAt.toLocaleString()}</p>}
              </div>
            )}
          </div>
        </Card>
      </PageShell>
    );
  }

  if (!registrationOpen && regAfterEnd) {
    return (
      <PageShell>
        <Card>
          <div className="p-8 text-center">
            <img src={logoImg} alt="Logo" className="w-12 h-12 rounded-xl object-cover mx-auto mb-4 border-2 border-white/20" />
            <div className="w-12 h-12 rounded-full bg-slate-500/20 flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-white mb-2">Registration Closed</h2>
            <p className="text-white/60 text-sm">{registrationMessage}</p>
            {(regStartAt || regEndAt) && (
              <div className="text-xs text-white/30 mt-4 space-y-1">
                {regStartAt && <p>Started: {regStartAt.toLocaleString()}</p>}
                {regEndAt && <p>Ended: {regEndAt.toLocaleString()}</p>}
              </div>
            )}
          </div>
        </Card>
      </PageShell>
    );
  }

  return (
    <PageShell>
      <Card>
        {/* Header */}
        <div className="px-8 pt-8 pb-6 border-b border-white/10 text-center">
          <img src={logoImg} alt="Logo" className="w-12 h-12 rounded-xl object-cover mx-auto mb-4 border-2 border-white/20" />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold mb-3">
            {event?.name || 'Event Registration'}
          </span>
          <h1 className="text-xl font-bold text-white mb-1">Register for {event?.name}</h1>
          <p className="text-white/50 text-sm">{registrationMessage || 'Fill in your details to register.'}</p>
          {(regStartAt || regEndAt) && (
            <div className="flex items-center justify-center gap-4 mt-3 text-xs text-white/40">
              {regStartAt && <span>Opens: {regStartAt.toLocaleString()}</span>}
              {regEndAt && <span>Closes: {regEndAt.toLocaleString()}</span>}
            </div>
          )}
          {regEndAt && registrationOpen && (
            <div className="mt-4">
              <p className="text-xs text-white/50 mb-2">Registration closes in</p>
              <div className="flex items-end justify-center gap-2">
                <CountdownBox value={closeCountdown.days} label="Days" />
                <CountdownSep />
                <CountdownBox value={closeCountdown.hours} label="Hours" />
                <CountdownSep />
                <CountdownBox value={closeCountdown.minutes} label="Min" />
                <CountdownSep />
                <CountdownBox value={closeCountdown.seconds} label="Sec" />
              </div>
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="px-8 py-6 space-y-4">
          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-white/80">Full Name <span className="text-red-400">*</span></label>
            <input name="name" value={form.name} onChange={handleChange} placeholder="Enter your full name"
              disabled={registering || !registrationOpen}
              className="w-full px-3 py-2 text-sm bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent disabled:opacity-50" />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-white/80">Email Address <span className="text-red-400">*</span></label>
            <input type="email" name="email" value={form.email} onChange={handleChange} placeholder="Enter your email address"
              disabled={registering || !registrationOpen}
              className="w-full px-3 py-2 text-sm bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent disabled:opacity-50" />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-white/80">Mobile Number <span className="text-red-400">*</span></label>
            <input type="tel" name="mobile" value={form.mobile} onChange={handleChange} placeholder="Enter your mobile number"
              disabled={registering || !registrationOpen}
              className="w-full px-3 py-2 text-sm bg-white/10 border border-white/20 rounded-lg text-white placeholder-white/30 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:border-transparent disabled:opacity-50" />
          </div>

          {event?.registrationFormFields?.length > 0 && (
            <div className="pt-4 border-t border-white/10">
              <p className="text-sm font-semibold text-white/70 mb-3">Additional Details</p>
              <DynamicEventForm
                formDefinition={event.registrationFormFields}
                values={form}
                onChange={(id, value) => { setForm(prev => ({ ...prev, [id]: value })); if (customFieldErrors[id]) setCustomFieldErrors(prev => ({ ...prev, [id]: '' })); }}
                errors={customFieldErrors}
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 bg-red-500/20 border border-red-400/30 rounded-xl px-4 py-3 text-sm text-red-300">
              <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {error}
            </div>
          )}

          <button type="submit" disabled={registering || !registrationOpen}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-xl transition-colors mt-2">
            {registering ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Registering…
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                {registrationOpen ? 'Register Now' : 'Registration Closed'}
              </>
            )}
          </button>
        </form>
      </Card>
    </PageShell>
  );
}
