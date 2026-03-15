import React, { useEffect, useState } from 'react';
import { useTenant } from './TenantContext';
import { createTenantDataService } from './services/TenantDataService';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import CircularProgress from '@mui/material/CircularProgress';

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

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d)) return dateStr;
  return d.toLocaleDateString();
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
    const handleClickOutside = () => {
      if (popover.visible) {
        setPopover({ visible: false, content: [], x: 0, y: 0 });
      }
    };
    if (popover.visible) {
      document.addEventListener('click', handleClickOutside);
    }
    return () => document.removeEventListener('click', handleClickOutside);
  }, [popover.visible]);

  useEffect(() => {
    if (!tenantId || !selectedEventId) return;
    const fetchDashboardData = async () => {
      setLoading(true);
      try {
        const tenantService = createTenantDataService(tenantId);
        const stats = await tenantService.getDashboardStats(selectedEventId);
        setTotalUsers(stats.totalUsers);
        setCheckedInUsers(stats.checkedInUsers);
        setPivotData(stats.pivotData);
        setUserWiseRows(stats.userWiseRows);
        setUsersData(stats.usersData);
        setMigrationNeeded(false);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        setMigrationNeeded(true);
        setTotalUsers(0);
        setCheckedInUsers(0);
        setPivotData({ rows: [], columns: [] });
        setUserWiseRows([]);
        setUsersData({});
      } finally {
        setLoading(false);
      }
    };
    fetchDashboardData();
  }, [tenantId, selectedEventId]);

  const handleMigrateData = async () => {
    if (!tenantId) return;
    try {
      setLoading(true);
      const tenantService = createTenantDataService(tenantId);
      await tenantService.migrateExistingData();
      const stats = await tenantService.getDashboardStats(selectedEventId);
      setTotalUsers(stats.totalUsers);
      setCheckedInUsers(stats.checkedInUsers);
      setPivotData(stats.pivotData);
      setUserWiseRows(stats.userWiseRows);
      setUsersData(stats.usersData);
      setMigrationNeeded(false);
    } catch (error) {
      console.error('Error migrating data:', error);
      alert('Failed to migrate data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  let pivotTableContent;
  if (loading) {
    pivotTableContent = <Box sx={{ py: 3, textAlign: 'center' }}>Loading table...</Box>;
  } else if (pivotData.rows.length === 0) {
    pivotTableContent = <Box sx={{ py: 3, textAlign: 'center' }}>No data available.</Box>;
  } else {
    pivotTableContent = (
      <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow sx={{ bgcolor: 'grey.100' }}>
              <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
              {pivotData.columns.map(optFor => (
                <TableCell key={optFor} sx={{ fontWeight: 600 }}>{optFor}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {pivotData.rows.map((row, idx) => (
              <TableRow key={row.date + idx} hover>
                <TableCell>{formatDate(row.date)}</TableCell>
                {pivotData.columns.map(optFor => (
                  <TableCell key={optFor}>{row[optFor]}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    );
  }

  let userWiseTableContent;
  if (loading) {
    userWiseTableContent = <Box sx={{ py: 3 }}>Loading table...</Box>;
  } else if (userWiseRows.length === 0) {
    userWiseTableContent = <Box sx={{ py: 3 }}>No data available.</Box>;
  } else {
    const pivotMap = {};
    const optForSet = new Set();
    userWiseRows.forEach(row => {
      const key = row.userId + '||' + row.date;
      if (!pivotMap[key]) {
        pivotMap[key] = { userId: row.userId, date: row.date, counts: {}, allTimes: {} };
      }
      const displayValue = row.time ? `${row.count}(${row.time})` : row.count.toString();
      pivotMap[key].counts[row.optFor] = displayValue;
      pivotMap[key].allTimes[row.optFor] = row.allTimes || [];
      optForSet.add(row.optFor);
    });
    const optForColumns = Array.from(optForSet).sort();
    const pivotRows = Object.values(pivotMap).sort((a, b) => {
      const nameA = a.userId && usersData[a.userId]?.name ? usersData[a.userId].name : a.userId;
      const nameB = b.userId && usersData[b.userId]?.name ? usersData[b.userId].name : b.userId;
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
        if (row.userId && usersData[row.userId]?.name) {
          displayName = usersData[row.userId].name + (usersData[row.userId].mobile ? ` (${usersData[row.userId].mobile})` : '');
        }
        const line = ['"' + String(displayName).replace(/"/g, '""') + '"', formatDate(row.date), ...optForColumns.map(optFor => row.counts[optFor] || '0')];
        lines.push(line.join(','));
      });
      downloadCSV(lines.join('\r\n'), 'user_wise_pivot.csv');
    }
    const showPopover = (event, times) => {
      if (times && times.length > 0) {
        setPopover({ visible: true, content: times, x: event.clientX, y: event.clientY });
      }
    };
    const hidePopover = () => setPopover({ visible: false, content: [], x: 0, y: 0 });

    userWiseTableContent = (
      <Box sx={{ mt: 4 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Typography variant="h6">User Wise Pivot Table</Typography>
          <Button variant="contained" size="small" onClick={exportUserWisePivotToCSV} disabled={pivotRows.length === 0}>
            Export as CSV
          </Button>
        </Box>
        <TableContainer component={Paper} variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: 'grey.100' }}>
                <TableCell sx={{ fontWeight: 600 }}>User Name</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
                {optForColumns.map(optFor => (
                  <TableCell key={optFor} sx={{ fontWeight: 600 }}>{optFor}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {pivotRows.map((row, idx) => {
                let displayName = row.userId;
                if (row.userId && usersData[row.userId]?.name) {
                  displayName = usersData[row.userId].name + (usersData[row.userId].mobile ? ` (${usersData[row.userId].mobile})` : '');
                }
                return (
                  <TableRow key={row.userId + row.date + idx} hover>
                    <TableCell>{displayName}</TableCell>
                    <TableCell>{formatDate(row.date)}</TableCell>
                    {optForColumns.map(optFor => {
                      const cellValue = row.counts[optFor] || 0;
                      const times = row.allTimes[optFor] || [];
                      const hasMultipleTimes = times.length > 1;
                      return (
                        <TableCell key={optFor}>
                          {cellValue}
                          {hasMultipleTimes && (
                            <Box
                              component="span"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (popover.visible) hidePopover();
                                else showPopover(e, times);
                              }}
                              title="Click to see all times"
                              sx={{
                                display: 'inline-block',
                                width: 14,
                                height: 14,
                                bgcolor: 'primary.main',
                                color: 'white',
                                borderRadius: '50%',
                                fontSize: 10,
                                fontWeight: 700,
                                textAlign: 'center',
                                lineHeight: '14px',
                                ml: 0.5,
                                cursor: 'pointer',
                                verticalAlign: 'middle',
                                '&:hover': { bgcolor: 'primary.dark' }
                              }}
                            >
                              i
                            </Box>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
        {popover.visible && (
          <Box
            sx={{
              position: 'fixed',
              left: popover.x + 10,
              top: popover.y - 10,
              bgcolor: 'background.paper',
              color: 'text.primary',
              p: 1.5,
              borderRadius: 1,
              fontSize: 13,
              maxWidth: 250,
              minWidth: 180,
              boxShadow: 2,
              border: '1px solid',
              borderColor: 'divider',
              pointerEvents: 'none',
              zIndex: 1300
            }}
          >
            <Typography variant="subtitle2" sx={{ borderBottom: 1, borderColor: 'divider', pb: 0.5, mb: 0.5, textAlign: 'center' }}>
              All Times ({popover.content.length})
            </Typography>
            {popover.content.sort().map((time, idx) => (
              <Box key={idx} sx={{ py: 0.5, px: 1, bgcolor: 'grey.100', borderRadius: 0.5, borderLeft: '4px solid', borderColor: 'primary.main', fontFamily: 'monospace', fontSize: 12 }}>
                {time}
              </Box>
            ))}
          </Box>
        )}
      </Box>
    );
  }

  if (!selectedEventId) {
    return (
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>Dashboard</Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', py: 6, px: 2, bgcolor: 'grey.50', borderRadius: 2, my: 2, border: '2px dashed', borderColor: 'grey.300' }}>
          <Box sx={{ fontSize: 48, color: 'grey.400', mb: 2 }}>
            <i className="fas fa-calendar-times"></i>
          </Box>
          <Typography variant="h6" sx={{ color: 'grey.600', mb: 1 }}>No Event Selected</Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 400 }}>
            Please select an event from the header dropdown to view dashboard data.
          </Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 2 }}>Dashboard</Typography>

      {migrationNeeded && (
        <Paper sx={{ p: 3, mb: 4, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', bgcolor: '#fff8f0', border: '1px solid', borderColor: 'warning.light' }}>
          <Box sx={{ fontSize: 32, color: 'warning.main' }}>
            <i className="fas fa-database"></i>
          </Box>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            <Typography variant="h6" sx={{ color: 'warning.dark', mb: 1 }}>Data Migration Required</Typography>
            <Typography sx={{ color: 'warning.dark', mb: 2 }}>Your existing data needs to be migrated to the new tenant-based system. This is a one-time process.</Typography>
            <Button variant="contained" color="warning" onClick={handleMigrateData} disabled={loading} startIcon={loading ? <CircularProgress size={16} color="inherit" /> : null}>
              {loading ? 'Migrating...' : 'Migrate Data Now'}
            </Button>
          </Box>
        </Paper>
      )}

      <Box sx={{ display: 'flex', gap: 2, mb: 4, flexWrap: 'wrap' }}>
        <Paper sx={{ minWidth: 220, py: 4, px: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <Typography sx={{ color: 'text.secondary', mb: 1 }}>Total Registered Users</Typography>
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'primary.main' }}>{loading ? '...' : totalUsers}</Typography>
        </Paper>
        <Paper sx={{ minWidth: 220, py: 4, px: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <Typography sx={{ color: 'text.secondary', mb: 1 }}>Check-in Users</Typography>
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'primary.main' }}>{loading ? '...' : checkedInUsers}</Typography>
        </Paper>
      </Box>

      <Box sx={{ mb: 4 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="h6">Opted Users by Date and Option</Typography>
          <Button variant="contained" size="small" disabled={loading || pivotData.rows.length === 0} onClick={() => downloadCSV(pivotDataToCSV(pivotData))}>
            Export as CSV
          </Button>
        </Box>
        <Box sx={{ width: '100%', overflowX: 'auto' }}>{pivotTableContent}</Box>
      </Box>

      <Box sx={{ mb: 4 }}>
        <Box sx={{ width: '100%', overflowX: 'auto' }}>{userWiseTableContent}</Box>
      </Box>
    </Box>
  );
};

export default Dashboard;
