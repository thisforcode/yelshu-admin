import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useTenant } from './TenantContext';
import { createEventService } from './services/EventService';

const EventSelector = () => {
  const { tenantId, selectedEventId, setSelectedEventId, isAuthenticated } = useTenant();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const loadEvents = async () => {
      if (!tenantId || !isAuthenticated) return;
      try {
        setLoading(true);
        const eventService = createEventService(tenantId);
        const eventData = await eventService.getEvents();
        setEvents(eventData);
        if (!selectedEventId && eventData.length > 0) {
          setSelectedEventId(eventData[0].id);
        }
      } catch (error) {
        console.error('EventSelector: Error loading events:', error);
        setEvents([]);
      } finally {
        setLoading(false);
      }
    };
    loadEvents();
  }, [tenantId, isAuthenticated, selectedEventId, setSelectedEventId]);

  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const activeEvents = useMemo(
    () => (events || []).filter((e) => String(e?.status || '').toLowerCase() === 'active'),
    [events]
  );

  useEffect(() => {
    if (activeEvents.length === 0) return;
    const isActive = activeEvents.some((e) => e.id === selectedEventId);
    if (!selectedEventId || !isActive) setSelectedEventId(activeEvents[0].id);
  }, [activeEvents, selectedEventId, setSelectedEventId]);

  const selectedEvent = useMemo(
    () => activeEvents.find((e) => e.id === selectedEventId) || null,
    [activeEvents, selectedEventId]
  );

  const fmt = (d) => {
    if (!d) return '';
    try {
      if (typeof d === 'object') {
        if (typeof d.toDate === 'function') return d.toDate().toLocaleDateString();
        if (d.seconds != null) return new Date(d.seconds * 1000).toLocaleDateString();
        if (d._seconds != null) return new Date(d._seconds * 1000).toLocaleDateString();
      }
      const dt = new Date(d);
      return isNaN(dt) ? String(d) : dt.toLocaleDateString();
    } catch { return String(d); }
  };

  if (!tenantId || !isAuthenticated || loading) {
    return (
      <div className="flex min-h-9 items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-[13px] text-slate-400">
        <svg viewBox="0 0 24 24" fill="none" className="size-4 shrink-0 animate-spin">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity="0.25" />
          <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" opacity="0.75" />
        </svg>
        <span>Loading…</span>
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="flex items-center gap-2">
        <span className="text-xs text-slate-400">No events</span>
        <button type="button" onClick={() => { window.location.href = '/events'; }} className="btn-primary btn-sm">
          Create Event
        </button>
      </div>
    );
  }

  if (activeEvents.length === 0) {
    return <span className="text-xs text-slate-400">No active events</span>;
  }

  return (
    <div className="relative" ref={containerRef}>
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-lg border-0 bg-slate-100 px-3 py-2 text-left text-[13px] font-medium text-slate-800 transition-colors hover:bg-slate-200"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0 text-slate-400" aria-hidden>
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
        <span className="min-w-0 flex-1 truncate">
          {selectedEvent ? selectedEvent.name : `Select event (${activeEvents.length})`}
        </span>
        <svg
          viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
          className={`size-3.5 shrink-0 text-slate-400 transition-transform duration-150 ${open ? 'rotate-180' : 'rotate-0'}`}
          aria-hidden
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Dropdown */}
      {open && (
        <div className="absolute top-[calc(100%+6px)] left-0 min-w-full w-[280px] bg-white border border-slate-100 rounded-2xl shadow-modal overflow-hidden z-[100]">
          <div className="px-3 py-2 border-b border-slate-100">
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider m-0">Active Events</p>
          </div>
          <ul className="max-h-[280px] overflow-y-auto py-1 m-0 list-none" role="listbox">
            {activeEvents.map((event) => {
              const isSelected = event.id === selectedEventId;
              return (
                <li key={event.id} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => { setSelectedEventId(event.id); setOpen(false); }}
                    className={`flex flex-col w-full px-3.5 py-2.5 border-none cursor-pointer text-left transition-colors
                      ${isSelected ? 'bg-indigo-50' : 'bg-transparent hover:bg-slate-50'}`}
                  >
                    <div className="flex items-center gap-2">
                      {isSelected && (
                        <svg viewBox="0 0 20 20" fill="currentColor" className="size-3.5 shrink-0 text-indigo-600" aria-hidden>
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      )}
                      <span className={`font-medium text-[13px] ${isSelected ? 'text-indigo-800' : 'text-slate-700'} ${isSelected ? '' : 'ml-[22px]'}`}>
                        {event.name}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 mb-0 ml-[22px]">
                      {fmt(event.startDate)}{event.endDate ? ` — ${fmt(event.endDate)}` : ''}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

export default EventSelector;
