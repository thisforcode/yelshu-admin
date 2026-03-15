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
    pivotTableContent = <div>Loading table...</div>;
  } else if (pivotData.rows.length === 0) {
    pivotTableContent = <div>No data available.</div>;
  } else {
    pivotTableContent = (
      <table className="w-full border-collapse rounded-lg overflow-hidden shadow-sm [&_th]:bg-gray-100 [&_th]:text-gray-600 [&_th]:font-semibold [&_th]:p-3 [&_th]:text-sm [&_td]:p-2.5 [&_td]:border-b [&_td]:border-gray-100 [&_tbody_tr:hover]:bg-blue-50/50 [&_tbody_tr:nth-child(even)]:bg-gray-50/80">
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
              <td>{formatDate(row.date)}</td>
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
    userWiseTableContent = <div>Loading table...</div>;
  } else if (userWiseRows.length === 0) {
    userWiseTableContent = <div>No data available.</div>;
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
      <div style={{ marginTop: 32 }}>
        <h2 style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span>User Wise Pivot Table</span>
          <button
            className="bg-blue-600 text-white border-none rounded py-1 px-3 text-sm font-medium cursor-pointer hover:bg-blue-800 disabled:bg-gray-300 disabled:cursor-not-allowed ml-4"
            style={{ marginLeft: 16, padding: '4px 12px', fontSize: 14 }}
            onClick={exportUserWisePivotToCSV}
            disabled={pivotRows.length === 0}
          >
            Export as CSV
          </button>
        </h2>
        <table className="w-full border-collapse rounded-lg overflow-hidden shadow-sm [&_th]:bg-gray-100 [&_th]:text-gray-600 [&_th]:font-semibold [&_th]:p-3 [&_th]:text-sm [&_td]:p-2.5 [&_td]:border-b [&_td]:border-gray-100 [&_tbody_tr:hover]:bg-blue-50/50 [&_tbody_tr:nth-child(even)]:bg-gray-50/80">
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
                  <td>{displayName}</td>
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
    );
  }

  if (!selectedEventId) {
    return (
      <div>
        <h1 className="text-2xl font-bold mb-4">Reports</h1>
        <div className="flex flex-col items-center justify-center text-center py-14 px-5 bg-gray-50 rounded-xl my-5 border-2 border-dashed border-gray-300">
          <div className="text-5xl text-gray-400 mb-5">
            <i className="fas fa-calendar-times"></i>
          </div>
          <div>
            <h3 className="text-2xl text-gray-600 font-semibold mb-2">No Event Selected</h3>
            <p className="text-base text-gray-500 max-w-md mx-auto m-0">Please select an event from the header dropdown to view reports.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Reports</h1>
      <div className="flex gap-6 mb-8 flex-wrap">
        <div className="bg-white rounded-xl shadow-sm min-w-[220px] py-8 px-10 flex flex-col items-center justify-center">
          <div className="text-lg text-[#22325a] mb-2 font-medium">Total Registered Users</div>
          <div className="text-4xl font-bold text-blue-600">{loading ? '...' : totalUsers}</div>
        </div>
        <div className="bg-white rounded-xl shadow-sm min-w-[220px] py-8 px-10 flex flex-col items-center justify-center">
          <div className="text-lg text-[#22325a] mb-2 font-medium">Check-in Users</div>
          <div className="text-4xl font-bold text-blue-600">{loading ? '...' : checkedInUsers}</div>
        </div>
      </div>

      <div className="mb-8">
        <h2 className="flex items-center justify-between mb-4">
          <span>Opted Users by Date and Option</span>
          <button
            className="bg-blue-600 text-white border-none rounded py-2 px-4 font-medium cursor-pointer text-sm hover:bg-blue-800 disabled:bg-gray-300 disabled:cursor-not-allowed ml-4"
            disabled={loading || pivotData.rows.length === 0}
            onClick={() => downloadCSV(pivotDataToCSV(pivotData))}
          >
            Export as CSV
          </button>
        </h2>
        <div className="w-full overflow-x-auto">
          {pivotTableContent}
        </div>
      </div>

      <div className="mb-8">
        <div className="w-full overflow-x-auto">
          {userWiseTableContent}
        </div>
      </div>
    </div>
  );
}

export default Reports;
