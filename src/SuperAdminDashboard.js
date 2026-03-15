import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useTenant } from './TenantContext';
import { createSuperAdminService } from './services/SuperAdminService';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TablePagination from '@mui/material/TablePagination';

const ROWS_PER_PAGE_OPTIONS = [5, 10, 25, 50];

const SuperAdminDashboard = ({ onLogout }) => {
  const { currentUser } = useTenant();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [systemStats, setSystemStats] = useState({
    totalTenants: 0,
    totalEvents: 0,
    totalUsers: 0,
    activeTenants: 0
  });
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError('');
        const superAdminService = createSuperAdminService();
        const [stats, tenantsData] = await Promise.all([
          superAdminService.getSystemStats(),
          superAdminService.getAllTenants()
        ]);
        setSystemStats(stats);
        setTenants(tenantsData);
      } catch (err) {
        console.error('Error loading super admin data:', err);
        setError('Failed to load system data. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  useEffect(() => {
    setPage(0);
  }, [tenants.length]);

  const handleSearch = async () => {
    const superAdminService = createSuperAdminService();
    if (!searchTerm.trim()) {
      try {
        const tenantsData = await superAdminService.getAllTenants();
        setTenants(tenantsData);
      } catch (err) {
        setError('Failed to load tenants data');
      }
      return;
    }
    try {
      const filteredTenants = await superAdminService.searchTenants(searchTerm);
      setTenants(filteredTenants);
    } catch (err) {
      setError('Failed to search tenants');
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const getRelativeTime = (dateString) => {
    if (!dateString) return 'Never';
    const now = new Date();
    const date = new Date(dateString);
    const diffDays = Math.floor((now - date) / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
  };

  const handleChangePage = (_, newPage) => setPage(newPage);
  const handleChangeRowsPerPage = (e) => {
    setRowsPerPage(parseInt(e.target.value, 10));
    setPage(0);
  };
  const paginatedTenants = tenants.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  const exportFilenameDate = () => new Date().toISOString().slice(0, 10);

  const handleExportCsv = () => {
    const headers = ['Name', 'Email', 'Status', 'Events', 'Users', 'Created', 'Last Activity'];
    const escapeCsv = (v) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = tenants.map((t) => [
      (t.name || t.email) ? (t.name || t.email) : 'Unnamed tenant',
      t.email || '',
      t.eventsCount > 0 ? 'Active' : 'Inactive',
      t.eventsCount,
      t.usersCount,
      formatDate(t.createdAt),
      getRelativeTime(t.lastActivity)
    ]);
    const csvContent = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    saveAs(blob, `tenants-${exportFilenameDate()}.csv`);
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(14);
    doc.text('Tenants Export', 14, 15);
    doc.setFontSize(10);
    doc.text(`Generated ${new Date().toLocaleString()}`, 14, 22);
    const head = [['Name', 'Email', 'Status', 'Events', 'Users', 'Created', 'Last Activity']];
    const body = tenants.map((t) => [
      (t.name || t.email) ? (t.name || t.email) : 'Unnamed tenant',
      t.email || '—',
      t.eventsCount > 0 ? 'Active' : 'Inactive',
      String(t.eventsCount),
      String(t.usersCount),
      formatDate(t.createdAt),
      getRelativeTime(t.lastActivity)
    ]);
    autoTable(doc, {
      startY: 28,
      head,
      body,
      theme: 'grid',
      headStyles: { fillColor: [200, 200, 200] },
      margin: { left: 14 }
    });
    doc.save(`tenants-${exportFilenameDate()}.pdf`);
  };

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <CircularProgress sx={{ mb: 2 }} />
          <Typography color="text.secondary">Loading super admin dashboard...</Typography>
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ mb: 4, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0 }}>Super Admin Dashboard</Typography>
          <Typography color="text.secondary">Welcome {currentUser?.email} - System Overview</Typography>
        </Box>
        {onLogout && (
          <Button variant="outlined" onClick={onLogout} sx={{ borderColor: 'grey.400', color: 'grey.700' }}>
            Logout
          </Button>
        )}
      </Box>

      {error && (
        <Alert severity="error" onClose={() => setError('')} sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 2, mb: 4 }}>
        {[
          { value: systemStats.totalTenants, label: 'Total Tenants', icon: '🏢' },
          { value: systemStats.activeTenants, label: 'Active Tenants', icon: '✅' },
          { value: systemStats.totalEvents, label: 'Total Events', icon: '🎉' },
          { value: systemStats.totalUsers, label: 'Total Users', icon: '👥' }
        ].map((item) => (
          <Paper key={item.label} sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2, border: '1px solid', borderColor: 'divider' }}>
            <Box sx={{ fontSize: 32, width: 56, height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'grey.100', borderRadius: 2, border: '2px solid', borderColor: 'grey.200' }}>
              {item.icon}
            </Box>
            <Box>
              <Typography variant="h4" sx={{ fontWeight: 700 }}>{item.value}</Typography>
              <Typography variant="body2" color="text.secondary">{item.label}</Typography>
            </Box>
          </Paper>
        ))}
      </Box>

      <Paper sx={{ p: 3, mb: 4 }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Search tenants by name, email, or recent events..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            sx={{ flex: 1, minWidth: 200 }}
          />
          <Button variant="contained" onClick={handleSearch}>Search</Button>
          {searchTerm && (
            <Button variant="outlined" onClick={() => { setSearchTerm(''); handleSearch(); }}>Clear</Button>
          )}
        </Box>
      </Paper>

      <Paper sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2, mb: 2 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>All Tenants ({tenants.length})</Typography>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button variant="outlined" size="small" onClick={handleExportCsv} disabled={tenants.length === 0}>
              Export CSV
            </Button>
            <Button variant="outlined" size="small" onClick={handleExportPdf} disabled={tenants.length === 0}>
              Export PDF
            </Button>
          </Box>
        </Box>
        {tenants.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 6 }}>
            <Typography color="text.secondary">No tenants found {searchTerm ? 'matching your search' : 'in the system'}.</Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ bgcolor: 'grey.100' }}>
                  <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Email</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">Events</TableCell>
                  <TableCell sx={{ fontWeight: 700 }} align="right">Users</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Created</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Last Activity</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {paginatedTenants.map((tenant) => (
                  <TableRow key={tenant.id} hover sx={{ '&:hover': { bgcolor: 'action.hover' } }}>
                    <TableCell>
                      <Box
                        component={Link}
                        to={`/super-admin/tenant/${tenant.id}`}
                        sx={{
                          color: 'primary.main',
                          textDecoration: 'none',
                          fontWeight: 600,
                          '&:hover': { textDecoration: 'underline', color: 'primary.dark' }
                        }}
                      >
                        {(tenant.name || tenant.email) ? (tenant.name || tenant.email) : 'Unnamed tenant'}
                      </Box>
                    </TableCell>
                    <TableCell>{tenant.email || '—'}</TableCell>
                    <TableCell>
                      <Typography
                        component="span"
                        variant="caption"
                        sx={{
                          py: 0.5,
                          px: 1.5,
                          borderRadius: '999px',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          bgcolor: tenant.eventsCount > 0 ? 'success.light' : 'error.light',
                          color: tenant.eventsCount > 0 ? 'success.dark' : 'error.dark'
                        }}
                      >
                        {tenant.eventsCount > 0 ? 'Active' : 'Inactive'}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">{tenant.eventsCount}</TableCell>
                    <TableCell align="right">{tenant.usersCount}</TableCell>
                    <TableCell>{formatDate(tenant.createdAt)}</TableCell>
                    <TableCell>{getRelativeTime(tenant.lastActivity)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <TablePagination
              component="div"
              count={tenants.length}
              page={page}
              onPageChange={handleChangePage}
              rowsPerPage={rowsPerPage}
              onRowsPerPageChange={handleChangeRowsPerPage}
              rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
              showFirstButton
              showLastButton
            />
          </TableContainer>
        )}
      </Paper>
    </Box>
  );
};

export default SuperAdminDashboard;
