import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useTenant } from './TenantContext';
import { createSuperAdminService } from './services/SuperAdminService';

const ROWS_PER_PAGE_OPTIONS = [5, 10, 25, 50];

const SuperAdminDashboard = ({ onLogout }) => {
  const { currentUser } = useTenant();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [systemStats, setSystemStats] = useState({ totalTenants: 0, totalEvents: 0, totalUsers: 0, activeTenants: 0 });
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true); setError('');
        const svc = createSuperAdminService();
        const [stats, data] = await Promise.all([svc.getSystemStats(), svc.getAllTenants()]);
        setSystemStats(stats); setTenants(data);
      } catch { setError('Failed to load system data. Please try again.'); }
      finally { setLoading(false); }
    };
    load();
  }, []);

  useEffect(() => { setPage(0); }, [tenants.length]);

  const handleSearch = async () => {
    const svc = createSuperAdminService();
    try {
      if (!searchTerm.trim()) setTenants(await svc.getAllTenants());
      else setTenants(await svc.searchTenants(searchTerm));
    } catch { setError('Failed to search tenants'); }
  };

  const formatDate = (d) => !d ? 'Never' : new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  const relTime = (d) => {
    if (!d) return 'Never';
    const days = Math.floor((new Date() - new Date(d)) / 86400000);
    if (days === 0) return 'Today';
    if (days === 1) return '1 day ago';
    if (days < 7) return `${days} days ago`;
    if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
    if (days < 365) return `${Math.floor(days / 30)} months ago`;
    return `${Math.floor(days / 365)} years ago`;
  };

  const paginatedTenants = tenants.slice(page * rowsPerPage, (page + 1) * rowsPerPage);
  const totalPages = Math.ceil(tenants.length / rowsPerPage);
  const dateStr = () => new Date().toISOString().slice(0, 10);

  const handleExportCsv = () => {
    const esc = (v) => { const s = String(v ?? ''); return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s; };
    const headers = ['Name', 'Email', 'Status', 'Events', 'Users', 'Created', 'Last Activity'];
    const rows = tenants.map(t => [(t.name || t.email) || 'Unnamed', t.email || '', t.eventsCount > 0 ? 'Active' : 'Inactive', t.eventsCount, t.usersCount, formatDate(t.createdAt), relTime(t.lastActivity)]);
    const csv = [headers.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))].join('\n');
    saveAs(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `tenants-${dateStr()}.csv`);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(14); doc.text('Tenants Export', 14, 15);
    doc.setFontSize(10); doc.text(`Generated ${new Date().toLocaleString()}`, 14, 22);
    autoTable(doc, {
      startY: 28,
      head: [['Name', 'Email', 'Status', 'Events', 'Users', 'Created', 'Last Activity']],
      body: tenants.map(t => [(t.name || t.email) || 'Unnamed', t.email || '—', t.eventsCount > 0 ? 'Active' : 'Inactive', String(t.eventsCount), String(t.usersCount), formatDate(t.createdAt), relTime(t.lastActivity)]),
      theme: 'grid', headStyles: { fillColor: [79, 70, 229] }, margin: { left: 14 },
    });
    doc.save(`tenants-${dateStr()}.pdf`);
  };

  const STATS = [
    { value: systemStats.totalTenants, label: 'Total Tenants', color: 'bg-primary-50 text-primary-600',
      icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg> },
    { value: systemStats.activeTenants, label: 'Active Tenants', color: 'bg-emerald-50 text-emerald-600',
      icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg> },
    { value: systemStats.totalEvents, label: 'Total Events', color: 'bg-blue-50 text-blue-600',
      icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg> },
    { value: systemStats.totalUsers, label: 'Total Users', color: 'bg-violet-50 text-violet-600',
      icon: <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg> },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-primary-200 border-t-primary-600 rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-500">Loading super admin dashboard…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top bar */}
      <header className="bg-white border-b border-slate-100 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Super Admin</h1>
            <p className="text-xs text-slate-400 mt-0.5">{currentUser?.email}</p>
          </div>
          <button onClick={onLogout} className="btn-secondary btn-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign out
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8 space-y-6">
        {/* Error */}
        {error && (
          <div className="alert-error">
            <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <span>{error}</span>
            <button onClick={() => setError('')} className="ml-auto">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* Stats grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {STATS.map((s) => (
            <div key={s.label} className="stat-card">
              <div className={`stat-icon ${s.color}`}>{s.icon}</div>
              <div>
                <p className="text-3xl font-bold text-slate-900">{s.value}</p>
                <p className="text-sm text-slate-500">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="card p-4">
          <div className="flex gap-3 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </span>
              <input
                type="text"
                placeholder="Search tenants by name or email…"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                className="input pl-9"
              />
            </div>
            <button onClick={handleSearch} className="btn-primary">Search</button>
            {searchTerm && (
              <button onClick={() => { setSearchTerm(''); handleSearch(); }} className="btn-secondary">Clear</button>
            )}
          </div>
        </div>

        {/* Tenants table */}
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-slate-900">All Tenants</h2>
              <p className="text-xs text-slate-400 mt-0.5">{tenants.length} tenant{tenants.length !== 1 ? 's' : ''}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={handleExportCsv} disabled={tenants.length === 0} className="btn-secondary btn-sm">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                CSV
              </button>
              <button onClick={handleExportPdf} disabled={tenants.length === 0} className="btn-secondary btn-sm">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                PDF
              </button>
            </div>
          </div>

          {tenants.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <svg className="w-12 h-12 text-slate-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <p className="text-sm text-slate-500">No tenants found {searchTerm ? 'matching your search' : 'in the system'}.</p>
            </div>
          ) : (
            <>
              <div className="table-wrap">
                <table className="data-table data-table--wide">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Status</th>
                      <th className="text-right">Events</th>
                      <th className="text-right">Users</th>
                      <th>Created</th>
                      <th>Last Activity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedTenants.map((tenant) => (
                      <tr key={tenant.id}>
                        <td>
                          <Link
                            to={`/super-admin/tenant/${tenant.id}`}
                            className="font-semibold text-primary-600 hover:text-primary-800 hover:underline transition-colors"
                          >
                            {(tenant.name || tenant.email) || 'Unnamed tenant'}
                          </Link>
                        </td>
                        <td className="text-slate-500">{tenant.email || '—'}</td>
                        <td>
                          <span className={tenant.eventsCount > 0 ? 'badge-green' : 'badge-gray'}>
                            {tenant.eventsCount > 0 ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="text-right font-mono text-slate-700">{tenant.eventsCount}</td>
                        <td className="text-right font-mono text-slate-700">{tenant.usersCount}</td>
                        <td className="text-slate-500">{formatDate(tenant.createdAt)}</td>
                        <td className="text-slate-500">{relTime(tenant.lastActivity)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-100 bg-slate-50/50">
                <span className="text-sm text-slate-500">
                  {page * rowsPerPage + 1}–{Math.min((page + 1) * rowsPerPage, tenants.length)} of {tenants.length}
                </span>
                <div className="flex items-center gap-2">
                  <button onClick={() => setPage(0)} disabled={page === 0} className="btn-secondary btn-sm">«</button>
                  <button onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0} className="btn-secondary btn-sm">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                  </button>
                  <span className="text-sm text-slate-700">Page {page + 1} of {totalPages}</span>
                  <button onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1} className="btn-secondary btn-sm">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  </button>
                  <button onClick={() => setPage(totalPages - 1)} disabled={page >= totalPages - 1} className="btn-secondary btn-sm">»</button>
                  <select className="input w-auto text-sm py-1.5" value={rowsPerPage} onChange={e => { setRowsPerPage(Number(e.target.value)); setPage(0); }}>
                    {ROWS_PER_PAGE_OPTIONS.map(n => <option key={n} value={n}>{n} / page</option>)}
                  </select>
                </div>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default SuperAdminDashboard;
