import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useTenant } from './TenantContext';
import { createEventService } from './services/EventService';

const STATUS_STYLES = {
  active:    'badge-green',
  completed: 'badge-blue',
  cancelled: 'badge-red',
};

function StatusBadge({ status }) {
  const s = (status || 'active').toLowerCase();
  return <span className={STATUS_STYLES[s] || 'badge-gray'}>{s.charAt(0).toUpperCase() + s.slice(1)}</span>;
}

function CalendarIcon() {
  return (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
  );
}

const Events = () => {
  const { tenantId } = useTenant();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [error, setError] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const loadEvents = useCallback(async () => {
    try {
      setLoading(true);
      const svc = createEventService(tenantId);
      const data = filterStatus === 'all' ? await svc.getEvents() : await svc.getEventsByStatus(filterStatus);
      setEvents(data); setError('');
    } catch (err) {
      setError('Failed to load events');
    } finally { setLoading(false); }
  }, [tenantId, filterStatus]);

  useEffect(() => { if (tenantId) loadEvents(); }, [tenantId, loadEvents]);

  const handleSearch = async () => {
    if (!searchTerm.trim()) { loadEvents(); return; }
    try {
      setLoading(true);
      const svc = createEventService(tenantId);
      setEvents(await svc.searchEvents(searchTerm));
    } catch { setError('Failed to search events'); }
    finally { setLoading(false); }
  };

  const handleDelete = async (eventId) => {
    try {
      await createEventService(tenantId).deleteEvent(eventId);
      setEvents(events.filter(e => e.id !== eventId));
      setDeleteConfirm(null);
    } catch { setError('Failed to delete event'); }
  };

  const handleStatusChange = async (eventId, newStatus) => {
    try {
      await createEventService(tenantId).updateEvent(eventId, { status: newStatus });
      loadEvents();
    } catch { setError('Failed to update event status'); }
  };

  const handleGenerateLink = async (event) => {
    try {
      const svc = createEventService(tenantId);
      let updated = event;
      if (!event.publicRegistrationId) {
        const token = Math.random().toString(36).substr(2, 9);
        await svc.updateEvent(event.id, { publicRegistrationId: token });
        updated = { ...event, publicRegistrationId: token };
      }
      const url = `${window.location.origin}/r/${tenantId}/${event.id}/${updated.publicRegistrationId}`;
      await navigator.clipboard.writeText(url);
      alert('Link copied: ' + url);
      loadEvents();
    } catch { setError('Failed to generate public link'); }
  };

  const filteredEvents = events.filter(e =>
    !searchTerm ||
    e.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatDate = (ts) => {
    if (!ts) return 'N/A';
    const d = ts.toDate ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="page-title">Events</h1>
          <p className="page-subtitle">Manage and organise your events</p>
        </div>
        <Link to="/create-event" className="btn-primary w-full shrink-0 justify-center sm:w-auto">
          <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create Event
        </Link>
      </div>

      {/* Error */}
      {error && (
        <div className="alert-error">
          <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-stretch">
        <div className="relative min-w-0 w-full sm:min-w-[12rem] sm:flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </span>
          <input
            type="text"
            placeholder="Search events…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="input w-full pl-9"
          />
        </div>
        <div className="flex w-full flex-col gap-3 sm:w-auto sm:shrink-0 sm:flex-row sm:items-center">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="input w-full min-w-0 sm:w-44"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <button type="button" onClick={handleSearch} className="btn-primary w-full shrink-0 sm:w-auto">
            Search
          </button>
        </div>
      </div>

      {/* Loading */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="text-center">
            <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-slate-400">Loading events…</p>
          </div>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="flex w-full min-w-0 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white px-4 py-16 text-center sm:py-20">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-4">
            <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="text-lg font-semibold text-slate-700 mb-1">No Events Found</h3>
          <p className="text-sm text-slate-400 mb-4 max-w-sm">
            {searchTerm ? 'No events match your search.' : 'You haven\'t created any events yet.'}
          </p>
          {!searchTerm && (
            <Link to="/create-event" className="btn-primary">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Your First Event
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredEvents.map((event) => (
            <div key={event.id} className="card min-w-0 hover:shadow-md transition-shadow duration-200">
              {/* Card header */}
              <div className="px-5 pt-5 pb-4 border-b border-slate-50">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-slate-900 text-base leading-tight truncate">{event.name}</h3>
                    {event.description && (
                      <p className="text-sm text-slate-500 mt-1 line-clamp-2">{event.description}</p>
                    )}
                  </div>
                  <StatusBadge status={event.status} />
                </div>
              </div>

              {/* Card body */}
              <div className="px-5 py-4 space-y-3">
                {/* Dates */}
                <div className="grid grid-cols-1 gap-2 text-xs text-slate-500 sm:grid-cols-2">
                  {event.startDate && (
                    <div className="flex min-w-0 items-start gap-1.5">
                      <CalendarIcon />
                      <span className="min-w-0 break-words"><strong className="text-slate-700">Start:</strong> {formatDate(event.startDate)}</span>
                    </div>
                  )}
                  {event.endDate && (
                    <div className="flex min-w-0 items-start gap-1.5">
                      <CalendarIcon />
                      <span className="min-w-0 break-words"><strong className="text-slate-700">End:</strong> {formatDate(event.endDate)}</span>
                    </div>
                  )}
                  {event.registrationStart && (
                    <div className="flex min-w-0 items-start gap-1.5">
                      <CalendarIcon />
                      <span className="min-w-0 break-words"><strong className="text-slate-700">Reg. start:</strong> {formatDate(event.registrationStart)}</span>
                    </div>
                  )}
                  {event.registrationEnd && (
                    <div className="flex min-w-0 items-start gap-1.5">
                      <CalendarIcon />
                      <span className="min-w-0 break-words"><strong className="text-slate-700">Reg. end:</strong> {formatDate(event.registrationEnd)}</span>
                    </div>
                  )}
                </div>

                {event.location && (
                  <div className="flex min-w-0 items-start gap-1.5 text-xs text-slate-500">
                    <svg className="mt-0.5 h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span className="min-w-0 break-words">{event.location}</span>
                  </div>
                )}

                {/* Public registration link */}
                {event.publicRegistrationId && (
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                    <p className="mb-2 text-xs font-semibold text-slate-600">Public Registration Link</p>
                    <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-stretch">
                      <input
                        type="text"
                        readOnly
                        value={`${window.location.origin}/r/${tenantId}/${event.id}/${event.publicRegistrationId}`}
                        className="input min-w-0 flex-1 py-1.5 text-xs"
                        onFocus={(e) => e.target.select()}
                      />
                      <div className="flex shrink-0 gap-2 sm:items-stretch">
                        <button
                          type="button"
                          title="Copy"
                          className="btn-icon btn-secondary flex-1 sm:flex-none"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(`${window.location.origin}/r/${tenantId}/${event.id}/${event.publicRegistrationId}`);
                            } catch {}
                          }}
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                        </button>
                        <a
                          href={`${window.location.origin}/r/${tenantId}/${event.id}/${event.publicRegistrationId}`}
                          target="_blank"
                          rel="noreferrer"
                          title="Open"
                          className="btn-icon btn-secondary flex-1 sm:flex-none"
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                          </svg>
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Card footer / actions */}
              <div className="flex flex-col gap-3 px-5 pb-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <select
                  value={event.status || 'active'}
                  onChange={(e) => handleStatusChange(event.id, e.target.value)}
                  className="input w-full py-1.5 text-xs sm:w-auto sm:min-w-[9rem]"
                >
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>

                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {!event.publicRegistrationId && (
                    <button
                      type="button"
                      onClick={() => handleGenerateLink(event)}
                      className="btn-secondary btn-sm"
                      title="Generate public link"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                      </svg>
                      Generate Link
                    </button>
                  )}
                  <Link
                    to={`/edit-event/${event.id}`}
                    className="btn-secondary btn-sm"
                    title="Edit"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Edit
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm(event.id)}
                    className="btn-icon text-red-500 hover:bg-red-50 transition-colors rounded-lg p-2"
                    title="Delete"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Delete confirm modal */}
      {deleteConfirm && (
        <div className="modal-backdrop">
          <div className="modal-box max-w-sm">
            <div className="p-6 text-center">
              <div className="w-14 h-14 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Delete Event?</h3>
              <p className="text-sm text-slate-500 mb-6">This action cannot be undone. All associated data will be permanently removed.</p>
              <div className="flex gap-3">
                <button type="button" onClick={() => setDeleteConfirm(null)} className="btn-secondary flex-1">Cancel</button>
                <button type="button" onClick={() => handleDelete(deleteConfirm)} className="btn-danger flex-1">Delete</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Events;
