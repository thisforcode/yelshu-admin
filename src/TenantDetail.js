import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { createSuperAdminService } from './services/SuperAdminService';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';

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
    const loadTenantData = async () => {
      try {
        setLoading(true);
        setError('');
        const superAdminService = createSuperAdminService();
        const data = await superAdminService.getTenantDetails(tenantId);
        setTenantData(data);
      } catch (err) {
        console.error('Error loading tenant data:', err);
        setError('Failed to load tenant details. Please try again.');
      } finally {
        setLoading(false);
      }
    };
    loadTenantData();
  }, [tenantId]);

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', py: 6 }}>
          <CircularProgress sx={{ mb: 2 }} />
          <Typography color="text.secondary">Loading tenant details...</Typography>
        </Box>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Paper sx={{ textAlign: 'center', py: 6, bgcolor: 'error.light', color: 'error.dark' }}>
          <Typography>{error}</Typography>
          <Button component={Link} to="/super-admin" sx={{ mt: 2 }}>← Back to Super Admin</Button>
        </Paper>
      </Box>
    );
  }

  if (!tenantData) {
    return (
      <Box sx={{ p: 3 }}>
        <Paper sx={{ textAlign: 'center', py: 6, bgcolor: 'error.light', color: 'error.dark' }}>
          <Typography>Tenant not found</Typography>
          <Button component={Link} to="/super-admin" sx={{ mt: 2 }}>← Back to Super Admin</Button>
        </Paper>
      </Box>
    );
  }

  const { tenant, stats, events, users, usersByEvent } = tenantData;
  const displayName = tenant.name || tenant.email || tenant.id;

  const handleSaveName = async () => {
    const name = (editingName !== '' ? editingName : tenant.name || '').trim() || null;
    setSavingName(true);
    setNameSaveMsg('');
    try {
      const superAdminService = createSuperAdminService();
      await superAdminService.updateTenantName(tenantId, name);
      setTenantData((prev) => prev ? { ...prev, tenant: { ...prev.tenant, name } } : prev);
      setEditingName('');
      setNameSaveMsg(name ? 'Display name saved.' : 'Display name cleared.');
    } catch (err) {
      setNameSaveMsg(err.message || 'Failed to save.');
    } finally {
      setSavingName(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ mb: 4, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
        <Box>
          <Button component={Link} to="/super-admin" sx={{ mb: 1 }}>← Back to Super Admin</Button>
          <Typography variant="h4" sx={{ fontWeight: 700, my: 1 }}>Tenant Details</Typography>
          <Typography variant="h6" color="text.secondary">
            {displayName === tenant.id && !tenant.name && !tenant.email ? 'Unnamed tenant' : displayName}
          </Typography>
        </Box>
        {onLogout && (
          <Button variant="outlined" onClick={onLogout}>Logout</Button>
        )}
      </Box>

      {/* Super admin: set display name for this tenant */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1 }}>Display name (for super admin list)</Typography>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            size="small"
            placeholder={tenant.name || tenant.email || 'e.g. Acme Events'}
            value={editingName !== '' ? editingName : (tenant.name || '')}
            onChange={(e) => setEditingName(e.target.value)}
            sx={{ minWidth: 240 }}
          />
          <Button variant="contained" onClick={handleSaveName} disabled={savingName}>
            {savingName ? 'Saving…' : 'Save name'}
          </Button>
        </Box>
        {nameSaveMsg && <Alert severity={nameSaveMsg.startsWith('Failed') ? 'error' : 'success'} sx={{ mt: 2 }}>{nameSaveMsg}</Alert>}
      </Paper>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 2, mb: 4 }}>
        {[
          { value: stats.totalEvents, label: 'Total Events', icon: '🎉' },
          { value: stats.activeEvents, label: 'Active Events', icon: '✅' },
          { value: stats.totalUsers, label: 'Total Users', icon: '👥' }
        ].map((item) => (
          <Paper key={item.label} sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 2, border: '1px solid', borderColor: 'divider' }}>
            <Box sx={{ fontSize: 24, width: 56, height: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'grey.100', borderRadius: 2, border: '2px solid', borderColor: 'grey.200' }}>
              {item.icon}
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }} noWrap={item.truncate} title={item.truncate ? String(item.value) : undefined}>
                {item.value}
              </Typography>
              <Typography variant="body2" color="text.secondary">{item.label}</Typography>
            </Box>
          </Paper>
        ))}
      </Box>

      <Tabs value={selectedTab} onChange={(e, v) => setSelectedTab(v)} sx={{ borderBottom: 2, borderColor: 'divider', mb: 2 }}>
        <Tab label="Overview" />
        <Tab label={`Events (${events.length})`} />
        <Tab label={`All Users (${users.length})`} />
      </Tabs>

      <Paper sx={{ p: 3, mt: 2 }}>
        {selectedTab === 0 && (
          <Box>
            <Box sx={{ bgcolor: 'grey.50', borderRadius: 1, p: 3, mb: 3 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>Tenant Information</Typography>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 2 }}>
                {[
                  ...(tenant.name ? [{ label: 'Name:', value: tenant.name }] : []),
                  ...(tenant.email ? [{ label: 'Email:', value: tenant.email }] : []),
                  { label: 'Created:', value: formatDate(tenant.createdAt) }
                ].map((row) => (
                  <Box key={row.label}>
                    <Typography variant="caption" color="text.secondary">{row.label}</Typography>
                    <Typography variant="body2" fontWeight={600}>{row.value}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
            <Box sx={{ bgcolor: 'grey.50', borderRadius: 1, p: 3 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>Recent Events</Typography>
              {events.length > 0 ? (
                <Box sx={{ maxHeight: 400, overflow: 'auto' }}>
                  {events.slice(0, 5).map((event) => (
                    <Paper key={event.id} sx={{ p: 2, mb: 2 }}>
                      <Typography variant="subtitle2" fontWeight={600}>{event.name || event.id}</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{event.description || 'No description'}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        Created: {formatDate(event.createdAt)} | Status:{' '}
                        <Box component="span" sx={{ py: 0.25, px: 1, borderRadius: 1, fontSize: '0.75rem', fontWeight: 600, bgcolor: event.status === 'active' ? 'success.light' : event.status === 'completed' ? 'info.light' : 'error.light', color: event.status === 'active' ? 'success.dark' : event.status === 'completed' ? 'info.dark' : 'error.dark' }}>
                          {event.status}
                        </Box>
                      </Typography>
                      <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>
                        {usersByEvent[event.id]?.users?.length || 0} users
                      </Typography>
                    </Paper>
                  ))}
                </Box>
              ) : (
                <Typography color="text.secondary">No events found for this tenant.</Typography>
              )}
            </Box>
          </Box>
        )}

        {selectedTab === 1 && (
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>All Events</Typography>
            {events.length > 0 ? (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'grey.100' }}>
                      <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Description</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Users</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Created</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {events.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>{event.name || event.id}</TableCell>
                        <TableCell>{event.description || 'No description'}</TableCell>
                        <TableCell>
                          <Box component="span" sx={{ py: 0.25, px: 1, borderRadius: 1, fontSize: '0.75rem', fontWeight: 600, bgcolor: event.status === 'active' ? 'success.light' : event.status === 'completed' ? 'info.light' : 'error.light', color: event.status === 'active' ? 'success.dark' : event.status === 'completed' ? 'info.dark' : 'error.dark' }}>
                            {event.status}
                          </Box>
                        </TableCell>
                        <TableCell>{usersByEvent[event.id]?.users?.length || 0}</TableCell>
                        <TableCell>{formatDate(event.createdAt)}</TableCell>
                        <TableCell>
                          <Button size="small" variant="contained" onClick={() => setSelectedTab(2)}>View Users</Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography color="text.secondary">No events found for this tenant.</Typography>
            )}
          </Box>
        )}

        {selectedTab === 2 && (
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>All Users</Typography>
            {users.length > 0 ? (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow sx={{ bgcolor: 'grey.100' }}>
                      <TableCell sx={{ fontWeight: 600 }}>Name</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Email</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Mobile</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Guest Type</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Event</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>Created</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {users.map((user) => {
                      const userEvent = events.find(e => e.id === user.eventId || e.id === user['event-id']);
                      return (
                        <TableRow key={user.id}>
                          <TableCell>{user.name || 'N/A'}</TableCell>
                          <TableCell>{user.email || 'N/A'}</TableCell>
                          <TableCell>{user.mobile || 'N/A'}</TableCell>
                          <TableCell>{user.guestType || 'N/A'}</TableCell>
                          <TableCell>{userEvent ? userEvent.name || userEvent.id : 'Unknown Event'}</TableCell>
                          <TableCell>{formatDate(user.createdAt)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography color="text.secondary">No users found for this tenant.</Typography>
            )}
          </Box>
        )}
      </Paper>
    </Box>
  );
};

export default TenantDetail;
