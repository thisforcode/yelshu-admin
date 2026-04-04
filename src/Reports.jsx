import React, { useEffect, useState } from 'react';
import { useTenant } from './TenantContext';
import { createTenantDataService } from './services/TenantDataService';

// Helper to convert pivot data to CSV
function pivotDataToCSV(pivotData) {
  if (!pivotData || !pivotData.rows || !pivotData.columns) return '';
  const headers = ['Date', ...pivotData.columns];
  const lines = [headers.join(',')];
  pivotData.rows.forEach(row => {
    const line = [
      formatDate(row.date),
      ...pivotData.columns.map(optFor => row[optFor])
    ];
    lines.push(line.join(','));
  });
  return lines.join('\r\n');
}


// Helper to trigger CSV download
function downloadCSV(csv, filename = 'opted_users.csv') {
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// Helper to format date (assuming date is in a parseable format)
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString();
}



function Reports() {
  const { tenantId, selectedEventId } = useTenant();
  const [loading, setLoading] = useState(true);
  const [pivotData, setPivotData] = useState({ rows: [], columns: [] });
  const [userWiseRows, setUserWiseRows] = useState([]);
  const [checkedInUsers, setCheckedInUsers] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);
  const [usersData, setUsersData] = useState({});

  useEffect(() => {
    if (!tenantId || !selectedEventId) return;
    
    const fetchReportsData = async () => {
      setLoading(true);
      try {
        const tenantService = createTenantDataService(tenantId);
        const stats = await tenantService.getDashboardStats(selectedEventId);
        
        setTotalUsers(stats.totalUsers);
        setCheckedInUsers(stats.checkedInUsers);
        setPivotData(stats.pivotData);
        setUserWiseRows(stats.userWiseRows);
        setUsersData(stats.usersData);
      } catch (error) {
        console.error('Error fetching reports data:', error);
        setTotalUsers(0);
        setCheckedInUsers(0);
        setPivotData({ rows: [], columns: [] });
        setUserWiseRows([]);
        setUsersData({});
      } finally {
        setLoading(false);
      }
    };
    
    fetchReportsData();
  }, [tenantId, selectedEventId]);

  // ...existing code for rendering tables and content...

  let pivotTableContent;
  if (loading) {
    pivotTableContent = <div className="py-12 text-center text-sm text-slate-400">Loading table…</div>;
  } else if (pivotData.rows.length === 0) {
    pivotTableContent = <div className="py-12 text-center text-sm text-slate-400">No data available.</div>;
  } else {
    pivotTableContent = (
      <table className="data-table data-table--wide">
        <thead>
          <tr>
            <th>Date</th>
            {pivotData.columns.map(optFor => (
              <th key={optFor}>{optFor}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {pivotData.rows.map((row, idx) => (
            <tr key={row.date + idx}>
              <td className="font-medium text-slate-800">{formatDate(row.date)}</td>
              {pivotData.columns.map(optFor => (
                <td key={optFor}>{row[optFor]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }

  let userWiseTableContent;
  if (loading) {
    userWiseTableContent = <div className="py-12 text-center text-sm text-slate-400">Loading table…</div>;
  } else if (userWiseRows.length === 0) {
    userWiseTableContent = <div className="py-12 text-center text-sm text-slate-400">No data available.</div>;
  } else {
    const pivotMap = {};
    const optForSet = new Set();
    userWiseRows.forEach(row => {
      const key = row.userId + '||' + row.date;
      if (!pivotMap[key]) {
        pivotMap[key] = { userId: row.userId, date: row.date, counts: {} };
      }
      if (row.optFor === 'Beverages') {
        pivotMap[key].counts['Beverages'] = row.count;
      } else {
        pivotMap[key].counts[row.optFor] = row.count;
      }
      optForSet.add(row.optFor);
    });
    const optForColumns = Array.from(optForSet).sort();
    const pivotRows = Object.values(pivotMap).sort((a, b) => {
      const nameA = a.userId && usersData[a.userId] && usersData[a.userId].name ? usersData[a.userId].name : a.userId;
      const nameB = b.userId && usersData[b.userId] && usersData[b.userId].name ? usersData[b.userId].name : b.userId;
      if (nameA < nameB) return -1;
      if (nameA > nameB) return 1;
      if (a.date < b.date) return 1;
      if (a.date > b.date) return -1;
      return 0;
    });
    function exportUserWisePivotToCSV() {
      const headers = ['User Name', 'Date', ...optForColumns];
      const lines = [headers.join(',')];
      pivotRows.forEach(row => {
        let displayName = row.userId;
        if (row.userId && usersData[row.userId] && usersData[row.userId].name) {
          displayName = usersData[row.userId].name + (usersData[row.userId].mobile ? ` (${usersData[row.userId].mobile})` : '');
        }
        const line = [
          '"' + displayName.replace(/"/g, '""') + '"',
          formatDate(row.date),
          ...optForColumns.map(optFor => row.counts[optFor] || 0)
        ];
        lines.push(line.join(','));
      });
      downloadCSV(lines.join('\r\n'), 'user_wise_pivot.csv');
    }
    userWiseTableContent = (
      <>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="m-0 text-[15px] font-semibold text-slate-900">User-wise pivot</h2>
            <p className="mb-0 mt-0.5 text-xs text-slate-400">Breakdown per user and option</p>
          </div>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={exportUserWisePivotToCSV}
            disabled={pivotRows.length === 0}
          >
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
                <th>User Name</th>
                <th>Date</th>
                {optForColumns.map(optFor => (
                  <th key={optFor}>{optFor}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pivotRows.map((row, idx) => {
                let displayName = row.userId;
                if (row.userId && usersData[row.userId] && usersData[row.userId].name) {
                  displayName = usersData[row.userId].name + (usersData[row.userId].mobile ? ` (${usersData[row.userId].mobile})` : '');
                }
                return (
                  <tr key={row.userId + row.date + idx}>
                    <td className="font-medium text-slate-800">{displayName}</td>
                    <td>{formatDate(row.date)}</td>
                    {optForColumns.map(optFor => (
                      <td key={optFor}>{row.counts[optFor] || 0}</td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  if (!selectedEventId) {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">Reports</h1>
            <p className="page-subtitle">Event summaries and exports</p>
          </div>
        </div>
        <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white px-6 py-16 text-center">
          <div className="mb-4 flex size-14 items-center justify-center rounded-xl bg-slate-100">
            <svg className="size-7 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h3 className="mb-1.5 text-base font-semibold text-slate-600">No event selected</h3>
          <p className="m-0 max-w-xs text-[13px] text-slate-400">Select an event from the header dropdown to view reports.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">Event summaries and exports</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white px-6 py-5 shadow-card">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <svg className="size-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
          <div>
            <p className="mb-1 text-[13px] text-slate-500">Total registered users</p>
            <p className="m-0 text-[28px] font-bold leading-none text-slate-900">{loading ? '—' : totalUsers}</p>
          </div>
        </div>
        <div className="flex items-center gap-4 rounded-2xl border border-slate-100 bg-white px-6 py-5 shadow-card">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <svg className="size-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <p className="mb-1 text-[13px] text-slate-500">Check-in users</p>
            <p className="m-0 text-[28px] font-bold leading-none text-slate-900">{loading ? '—' : checkedInUsers}</p>
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="m-0 text-[15px] font-semibold text-slate-900">Opted users by date and option</h2>
            <p className="mb-0 mt-0.5 text-xs text-slate-400">Aggregated across sessions</p>
          </div>
          <button
            type="button"
            className="btn-secondary btn-sm"
            disabled={loading || pivotData.rows.length === 0}
            onClick={() => downloadCSV(pivotDataToCSV(pivotData))}
          >
            <svg className="size-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export CSV
          </button>
        </div>
        <div className="table-wrap">{pivotTableContent}</div>
      </div>

      <div className="card overflow-hidden">
        {userWiseTableContent}
      </div>
    </div>
  );
}

export default Reports;
