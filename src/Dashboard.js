import React, { useEffect, useState } from 'react';
import { useTenant } from './TenantContext';
import { createTenantDataService } from './services/TenantDataService';

function pivotDataToCSV(pivotData) {
  if (!pivotData || !pivotData.rows || !pivotData.columns) return '';
  const headers = ['Date', ...pivotData.columns];
  const lines = [headers.join(',')];
  pivotData.rows.forEach(row => {
    lines.push([formatDate(row.date), ...pivotData.columns.map(o => row[o])].join(','));
  });
  return lines.join('\r\n');
}

function downloadCSV(csv, filename = 'opted_users.csv') {
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(url);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return isNaN(d) ? dateStr : d.toLocaleDateString();
}

function StatCard({ label, value, icon, colorClass, bgClass, loading }) {
  return (
    <div className="flex items-center gap-4 bg-white rounded-2xl border border-slate-100 px-6 py-5 shadow-card">
      <div className={`flex size-12 shrink-0 items-center justify-center rounded-xl ${bgClass}`}>
        <span className={`inline-flex shrink-0 ${colorClass}`}>{icon}</span>
      </div>
      <div>
        <p className="text-[13px] text-slate-500 mb-1 m-0">{label}</p>
        <p className="text-[28px] font-bold text-slate-900 m-0 leading-none">
          {loading ? <span className="text-slate-300">—</span> : value}
        </p>
      </div>
    </div>
  );
}

const Dashboard = () => {
  const { tenantId, selectedEventId } = useTenant();
  const [totalUsers, setTotalUsers] = useState(0);
  const [checkedInUsers, setCheckedInUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [pivotData, setPivotData] = useState({ rows: [], columns: [] });
  const [userWiseRows, setUserWiseRows] = useState([]);
  const [usersData, setUsersData] = useState({});
  const [popover, setPopover] = useState({ visible: false, content: [], x: 0, y: 0 });
  const [migrationNeeded, setMigrationNeeded] = useState(false);

  useEffect(() => {
    const handler = () => { if (popover.visible) setPopover({ visible: false, content: [], x: 0, y: 0 }); };
    if (popover.visible) document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [popover.visible]);

  useEffect(() => {
    if (!tenantId || !selectedEventId) return;
    const fetchData = async () => {
      setLoading(true);
      try {
        const svc = createTenantDataService(tenantId);
        const stats = await svc.getDashboardStats(selectedEventId);
        setTotalUsers(stats.totalUsers); setCheckedInUsers(stats.checkedInUsers);
        setPivotData(stats.pivotData); setUserWiseRows(stats.userWiseRows);
        setUsersData(stats.usersData); setMigrationNeeded(false);
      } catch {
        setMigrationNeeded(true); setTotalUsers(0); setCheckedInUsers(0);
        setPivotData({ rows: [], columns: [] }); setUserWiseRows([]); setUsersData({});
      } finally { setLoading(false); }
    };
    fetchData();
  }, [tenantId, selectedEventId]);

  const handleMigrateData = async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      const svc = createTenantDataService(tenantId);
      await svc.migrateExistingData();
      const stats = await svc.getDashboardStats(selectedEventId);
      setTotalUsers(stats.totalUsers); setCheckedInUsers(stats.checkedInUsers);
      setPivotData(stats.pivotData); setUserWiseRows(stats.userWiseRows);
      setUsersData(stats.usersData); setMigrationNeeded(false);
    } catch { alert('Failed to migrate data.'); }
    finally { setLoading(false); }
  };

  if (!selectedEventId) {
    return (
      <div>
        <div className="page-header">
          <div><h1 className="page-title">Dashboard</h1><p className="page-subtitle">Event analytics and insights</p></div>
        </div>
        <div className="flex flex-col items-center justify-center text-center px-6 py-16 bg-white rounded-2xl border-2 border-dashed border-slate-200">
          <div className="w-14 h-14 bg-slate-100 rounded-xl flex items-center justify-center mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="text-base font-semibold text-slate-600 mb-1.5">No Event Selected</h3>
          <p className="text-[13px] text-slate-400 m-0 max-w-xs">Select an event from the header dropdown to view dashboard analytics.</p>
        </div>
      </div>
    );
  }

  // Build user-wise pivot
  let optForColumns = [];
  let pivotRows = [];
  if (!loading && userWiseRows.length > 0) {
    const pivotMap = {};
    const optForSet = new Set();
    userWiseRows.forEach(row => {
      const key = row.userId + '||' + row.date;
      if (!pivotMap[key]) pivotMap[key] = { userId: row.userId, date: row.date, counts: {}, allTimes: {} };
      pivotMap[key].counts[row.optFor] = row.time ? `${row.count}(${row.time})` : row.count.toString();
      pivotMap[key].allTimes[row.optFor] = row.allTimes || [];
      optForSet.add(row.optFor);
    });
    optForColumns = Array.from(optForSet).sort();
    pivotRows = Object.values(pivotMap).sort((a, b) => {
      const na = usersData[a.userId]?.name || a.userId;
      const nb = usersData[b.userId]?.name || b.userId;
      if (na < nb) return -1; if (na > nb) return 1;
      if (a.date < b.date) return 1; if (a.date > b.date) return -1;
      return 0;
    });
  }

  function exportUserWisePivotToCSV() {
    const headers = ['User Name', 'Date', ...optForColumns];
    const lines = [headers.join(',')];
    pivotRows.forEach(row => {
      let name = row.userId;
      if (usersData[row.userId]?.name)
        name = usersData[row.userId].name + (usersData[row.userId].mobile ? ` (${usersData[row.userId].mobile})` : '');
      lines.push([`"${String(name).replace(/"/g, '""')}"`, formatDate(row.date), ...optForColumns.map(o => row.counts[o] || '0')].join(','));
    });
    downloadCSV(lines.join('\r\n'), 'user_wise_pivot.csv');
  }

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Event analytics and check-in insights</p>
        </div>
      </div>

      {/* Migration banner */}
      {migrationNeeded && (
        <div className="alert-warning">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 mt-px">
            <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
          <div className="flex-1">
            <p className="font-semibold mb-1">Data Migration Required</p>
            <p className="text-[13px] mb-2.5">Your existing data needs to be migrated to the new tenant-based system. This is a one-time process.</p>
            <button onClick={handleMigrateData} disabled={loading} className="btn-primary btn-sm">
              {loading ? 'Migrating…' : 'Migrate Data Now'}
            </button>
          </div>
        </div>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard label="Total Registered Users" value={totalUsers} loading={loading}
          colorClass="text-indigo-600" bgClass="bg-indigo-50"
          icon={<svg className="size-[22px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>}
        />
        <StatCard label="Checked-in Users" value={checkedInUsers} loading={loading}
          colorClass="text-emerald-600" bgClass="bg-emerald-50"
          icon={<svg className="size-[22px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>}
        />
      </div>

      {/* Pivot table card */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="m-0 text-[15px] font-semibold text-slate-900">Opted Users by Date &amp; Option</h2>
            <p className="mb-0 mt-0.5 text-xs text-slate-400">Aggregated check-in data across all sessions</p>
          </div>
          <button className="btn-secondary btn-sm" disabled={loading || pivotData.rows.length === 0} onClick={() => downloadCSV(pivotDataToCSV(pivotData))}>
            <svg className="size-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export CSV
          </button>
        </div>
        <div className="table-wrap">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-400">Loading data…</div>
          ) : pivotData.rows.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">No data available for this event.</div>
          ) : (
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  <th>Date</th>
                  {pivotData.columns.map(col => <th key={col}>{col}</th>)}
                </tr>
              </thead>
              <tbody>
                {pivotData.rows.map((row, idx) => (
                  <tr key={row.date + idx}>
                    <td className="font-medium text-slate-800">{formatDate(row.date)}</td>
                    {pivotData.columns.map(col => <td key={col}>{row[col]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* User-wise pivot */}
      {!loading && userWiseRows.length > 0 && (
        <div className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="m-0 text-[15px] font-semibold text-slate-900">User-Wise Pivot Table</h2>
              <p className="mb-0 mt-0.5 text-xs text-slate-400">Individual check-in breakdown per user</p>
            </div>
            <button className="btn-secondary btn-sm" disabled={pivotRows.length === 0} onClick={exportUserWisePivotToCSV}>
              <svg className="size-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              Export CSV
            </button>
          </div>
          <div className="table-wrap">
            <table className="data-table data-table--wide">
              <thead>
                <tr>
                  {['User Name', 'Date', ...optForColumns].map(col => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pivotRows.map((row, idx) => {
                  let displayName = row.userId;
                  if (usersData[row.userId]?.name)
                    displayName = usersData[row.userId].name + (usersData[row.userId].mobile ? ` (${usersData[row.userId].mobile})` : '');
                  return (
                    <tr key={row.userId + row.date + idx}>
                      <td className="font-medium text-slate-800">{displayName}</td>
                      <td>{formatDate(row.date)}</td>
                      {optForColumns.map(col => {
                        const cellValue = row.counts[col] || 0;
                        const times = row.allTimes[col] || [];
                        return (
                          <td key={col}>
                            <span className="flex items-center gap-1">
                              {cellValue}
                              {times.length > 1 && (
                                <button type="button" onClick={(e) => { e.stopPropagation(); setPopover(p => p.visible ? { visible: false, content: [], x: 0, y: 0 } : { visible: true, content: times, x: e.clientX, y: e.clientY }); }}
                                  className="w-4 h-4 bg-indigo-600 text-white text-[9px] font-bold rounded-full border-none cursor-pointer flex items-center justify-center">i</button>
                              )}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Times popover */}
      {popover.visible && (
        <div className="fixed z-50 bg-white border border-slate-200 rounded-xl shadow-modal p-3 min-w-[160px] max-w-[220px] pointer-events-none"
          style={{ left: popover.x + 12, top: popover.y - 12 }}>
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-2 pb-1.5 border-b border-slate-100">All Times ({popover.content.length})</p>
          <div className="flex flex-col gap-1">
            {[...popover.content].sort().map((t, i) => (
              <div key={i} className="font-mono text-xs bg-slate-50 border-l-2 border-indigo-500 px-2 py-0.5 rounded text-slate-700">{t}</div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
