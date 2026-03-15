import React, { useState, useEffect, useMemo } from 'react';
import { useTenant } from './TenantContext';
import { createEventService } from './services/EventService';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';

const EventSelector = () => {
  const { tenantId, selectedEventId, setSelectedEventId, isAuthenticated } = useTenant();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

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
    const onDocClick = (e) => {
      if (!e.target.closest || !document) return;
      const el = e.target.closest('.event-selector-container');
      if (!el) setOpen(false);
    };
    if (open) document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, [open]);

  const activeEvents = useMemo(() => {
    return (events || []).filter((e) => String(e?.status || '').toLowerCase() === 'active');
  }, [events]);

  useEffect(() => {
    if (activeEvents.length === 0) return;
    const isSelectionActive = activeEvents.some((e) => e.id === selectedEventId);
    if (!selectedEventId || !isSelectionActive) {
      setSelectedEventId(activeEvents[0].id);
    }
  }, [activeEvents, selectedEventId, setSelectedEventId]);

  const handleEventChange = (eventId) => {
    setSelectedEventId(eventId);
    setOpen(false);
  };

  const selectedEvent = useMemo(() => {
    return activeEvents.find((event) => event.id === selectedEventId) || null;
  }, [activeEvents, selectedEventId]);

  const fmt = (d) => {
    if (!d) return '';
    try {
      if (typeof d === 'object') {
        if (typeof d.toDate === 'function') return d.toDate().toLocaleString();
        if (d.seconds != null) return new Date(d.seconds * 1000).toLocaleString();
        if (d._seconds != null) return new Date(d._seconds * 1000).toLocaleString();
      }
      const dt = new Date(d);
      return isNaN(dt) ? String(d) : dt.toLocaleString();
    } catch (e) {
      return String(d);
    }
  };

  if (!tenantId || !isAuthenticated || loading) {
    return (
      <Box className="event-selector-container" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        <Typography variant="body2" color="text.secondary">
          {!tenantId ? 'Waiting for tenant...' : !isAuthenticated ? 'Authenticating...' : 'Loading events...'}
        </Typography>
      </Box>
    );
  }

  if (events.length === 0) {
    return (
      <Box className="event-selector-container" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        <Typography variant="body2" color="text.secondary">No events available for this tenant</Typography>
        <Button size="small" variant="contained" onClick={() => { window.location.href = '/events'; }}>Create Event</Button>
      </Box>
    );
  }

  if (activeEvents.length === 0) {
    return (
      <Box className="event-selector-container" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        <Typography variant="body2" color="text.secondary">No active events</Typography>
      </Box>
    );
  }

  return (
    <Box className="event-selector-container" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
      <Box
        sx={{
          position: 'relative',
          minWidth: 180,
          flex: 1,
          cursor: 'pointer',
          '@media (max-width: 640px)': { minWidth: 0 }
        }}
        onClick={() => setOpen(!open)}
        role="button"
        tabIndex={0}
      >
        <Box
          sx={{
            py: 1,
            px: 1.5,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1,
            bgcolor: 'background.paper',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            maxWidth: '100%'
          }}
        >
          <Typography noWrap sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {selectedEvent ? selectedEvent.name : `Select an active event (${activeEvents.length})`}
          </Typography>
          <span style={{ marginLeft: 8, flexShrink: 0 }}>▾</span>
        </Box>
        <Box
          sx={{
            display: open ? 'block' : 'none',
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            bgcolor: 'background.paper',
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 1,
            boxShadow: 2,
            zIndex: 1000,
            maxHeight: 320,
            overflow: 'auto'
          }}
        >
          {activeEvents.map((event) => (
            <Box
              key={event.id}
              onClick={(e) => { e.stopPropagation(); handleEventChange(event.id); }}
              sx={{
                py: 1.25,
                px: 1.5,
                borderBottom: '1px solid',
                borderColor: 'grey.100',
                cursor: 'pointer',
                bgcolor: event.id === selectedEventId ? 'primary.light' : 'transparent',
                color: event.id === selectedEventId ? 'primary.dark' : 'text.primary',
                '&:hover': { bgcolor: event.id === selectedEventId ? 'primary.light' : 'action.hover' }
              }}
            >
              <Typography variant="body2" fontWeight={600}>{event.name}</Typography>
              <Typography variant="caption" sx={{ opacity: event.id === selectedEventId ? 0.9 : 0.7 }}>
                {fmt(event.startDate)} — {fmt(event.endDate)}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
};

export default EventSelector;
