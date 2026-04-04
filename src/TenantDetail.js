import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { createSuperAdminService } from './services/SuperAdminService';

const TenantDetail = ({ onLogout }) => {
  const { tenantId } = useParams();
  const [tenantData, setTenantData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTab, setSelectedTab] = useState(0);
  const [editingName, setEditingName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [nameSaveMsg, setNameSaveMsg] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true); setError('');
        const data = await createSuperAdminService().getTenantDetails(tenantId);
        setTenantData(data);
      } catch { setError('Failed to load tenant details. Please try again.'); }
      finally { setLoading(false); }
    };
    load();
  }, [tenantId]);

  const formatDate = (d) => {
    if (!d) return 'N/A';
    return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  const handleSaveName = async () => {
    const name = (editingName !== '' ? editingName : tenantData?.tenant?.name || '').trim() || null;
    setSavingName(true); setNameSaveMsg('');
    try {
      await createSuperAdminService().updateTenantName(tenantId, name);
      setTenantData((prev) => prev ? { ...prev, tenant: { ...prev.tenant, name } } : prev);
      setEditingName('');
      setNameSaveMsg(name ? 'Display name saved.' : 'Display name cleared.');
    } catch (err) { setNameSaveMsg(err.message || 'Failed to save.'); }
    finally { setSavingName(false); }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-500">Loading tenant details…</p>
        </div>
      </div>
    );
  }

  if (error || !tenantData) {
    return (
      <div className="min-h-screen bg-slate-50 p-6">
        <div className="card p-8 text-center max-w-md mx-auto">
          <p className="text-red-600 mb-4">{error || 'Tenant not found'}</p>
          <Link to="/super-admin" className="btn-primary">← Back to Super Admin</Link>
        </div>
      </div>
    );
  }

  const { tenant, stats, events, users, usersByEvent } = tenantData;
  const displayName = tenant.name || tenant.email || 'Unnamed tenant';

  const TABS = ['Overview', `Events (${events.length})`, `Users (${users.length})`];

  const statusBadge = (s) => {
    const map = { active: 'badge-green', completed: 'badge-blue', cancelled: 'badge-red' };
    return <span className={map[s] || 'badge-gray'}>{s || 'unknown'}</span>;
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/super-admin" className="btn-secondary btn-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
              Back
            </Link>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Tenant Details</h1>
              <p className="text-xs text-slate-400">{displayName}</p>
            </div>
          </div>
          {onLogout && (
            <button onClick={onLogout} className="btn-secondary btn-sm">Sign out</button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6 space-y-5">
        {/* Display name editor */}
        <div className="card p-5">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Display Name (Super Admin List)</p>
          <div className="flex gap-3 flex-wrap items-center">
            <input
              type="text"
              placeholder={tenant.name || tenant.email || 'e.g. Acme Events'}
              value={editingName !== '' ? editingName : (tenant.name || '')}
              onChange={(e) => setEditingName(e.target.value)}
              className="input max-w-xs"
            />
            <button onClick={handleSaveName} disabled={savingName} className="btn-primary">
              {savingName ? 'Saving…' : 'Save Name'}
            </button>
          </div>
          {nameSaveMsg && (
            <div className={`mt-3 text-sm ${nameSaveMsg.startsWith('Failed') ? 'alert-error' : 'alert-success'}`}>
              {nameSaveMsg}
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { value: stats.totalEvents, label: 'Total Events' },
            { value: stats.activeEvents, label: 'Active Events' },
            { value: stats.totalUsers, label: 'Total Users' },
          ].map((s) => (
            <div key={s.label} className="stat-card">
              <div>
                <p className="text-3xl font-bold text-slate-900">{s.value}</p>
                <p className="text-sm text-slate-500">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="card overflow-hidden">
          <div className="flex border-b border-slate-100">
            {TABS.map((tab, i) => (
              <button key={i} type="button" onClick={() => setSelectedTab(i)}
                className={`px-5 py-3 text-sm font-medium transition-colors border-b-2 -mb-px
                  ${selectedTab === i ? 'border-primary-600 text-primary-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
                {tab}
              </button>
            ))}
          </div>

          <div className="p-5">
            {selectedTab === 0 && (
              <div className="space-y-5">
                <div className="bg-slate-50 rounded-xl p-4">
                  <h3 className="text-sm font-semibold text-slate-800 mb-3">Tenant Information</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      tenant.name && { label: 'Name', value: tenant.name },
                      tenant.email && { label: 'Email', value: tenant.email },
                      { label: 'Created', value: formatDate(tenant.createdAt) },
                    ].filter(Boolean).map((r) => (
                      <div key={r.label}>
                        <p className="text-xs text-slate-400 mb-0.5">{r.label}</p>
                        <p className="text-sm font-semibold text-slate-800">{r.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-800 mb-3">Recent Events</h3>
                  {events.length === 0 ? (
                    <p className="text-sm text-slate-400">No events found.</p>
                  ) : (
                    <div className="space-y-2">
                      {events.slice(0, 5).map((ev) => (
                        <div key={ev.id} className="bg-white border border-slate-100 rounded-xl p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-slate-900 text-sm">{ev.name || ev.id}</p>
                              <p className="text-xs text-slate-400 mt-0.5">{ev.description || 'No description'}</p>
                            </div>
                            {statusBadge(ev.status)}
                          </div>
                          <p className="text-xs text-slate-400 mt-2">
                            Created: {formatDate(ev.createdAt)} · {usersByEvent[ev.id]?.users?.length || 0} users
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {selectedTab === 1 && (
              <div>
                <h3 className="text-sm font-semibold text-slate-800 mb-3">All Events</h3>
                {events.length === 0 ? (
                  <p className="text-sm text-slate-400">No events found.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table data-table--wide">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Description</th>
                          <th>Status</th>
                          <th className="text-right">Users</th>
                          <th>Created</th>
                        </tr>
                      </thead>
                      <tbody>
                        {events.map((ev) => (
                          <tr key={ev.id}>
                            <td className="font-medium text-slate-900">{ev.name || ev.id}</td>
                            <td className="text-slate-500 max-w-xs truncate">{ev.description || '—'}</td>
                            <td>{statusBadge(ev.status)}</td>
                            <td className="text-right font-mono">{usersByEvent[ev.id]?.users?.length || 0}</td>
                            <td className="text-slate-500">{formatDate(ev.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {selectedTab === 2 && (
              <div>
                <h3 className="text-sm font-semibold text-slate-800 mb-3">All Users</h3>
                {users.length === 0 ? (
                  <p className="text-sm text-slate-400">No users found.</p>
                ) : (
                  <div className="table-wrap">
                    <table className="data-table data-table--wide">
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Email</th>
                          <th>Mobile</th>
                          <th>Guest Type</th>
                          <th>Event</th>
                          <th>Created</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((user) => {
                          const userEvent = events.find(e => e.id === user.eventId || e.id === user['event-id']);
                          return (
                            <tr key={user.id}>
                              <td className="font-medium text-slate-900">{user.name || 'N/A'}</td>
                              <td className="text-slate-500">{user.email || '—'}</td>
                              <td className="font-mono text-sm">{user.mobile || '—'}</td>
                              <td>{user.guestType ? <span className="badge-gray">{user.guestType}</span> : '—'}</td>
                              <td className="text-slate-500">{userEvent ? userEvent.name || userEvent.id : 'Unknown'}</td>
                              <td className="text-slate-500">{formatDate(user.createdAt)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default TenantDetail;
