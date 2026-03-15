import { useEffect, useState } from 'react';
import { useTenant } from './TenantContext';
import { createTenantDataService } from './services/TenantDataService';
import { QRCodeCanvas } from 'qrcode.react';
import Papa from 'papaparse';
import './Users.css';

export default function Users() {
  const { tenantId, selectedEventId } = useTenant();
  const [usersData, setUsersData] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  // Pagination states
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  // const [lastKey, setLastKey] = useState(null); // Removed unused state
  const [loading, setLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', mobile: '', guestType: '', status: 1 });
  const [formError, setFormError] = useState('');
  const [adding, setAdding] = useState(false);
  const [editUserId, setEditUserId] = useState(null);
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrUserId, setQrUserId] = useState(null);

  // Bulk upload states
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkRows, setBulkRows] = useState([]); // {row, errors, isValid, originalIdx}
  const [bulkInvalidCount, setBulkInvalidCount] = useState(0);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [migrationNeeded, setMigrationNeeded] = useState(false);

  // Fetch total count (for pagination)
  useEffect(() => {
    if (!tenantId || !selectedEventId) return;
    
    const fetchCount = async () => {
      try {
        const tenantService = createTenantDataService(tenantId);
        const users = await tenantService.getUsers(selectedEventId);
        setTotalCount(users.length);
        setMigrationNeeded(false);
      } catch (error) {
        console.error('Error fetching user count:', error);
        setTotalCount(0);
        setMigrationNeeded(true);
      }
    };
    
    fetchCount();
  }, [tenantId, selectedEventId]);

  // Fetch paginated users
  useEffect(() => {
    if (!tenantId || !selectedEventId) return;
    
    const fetchUsers = async () => {
      setLoading(true);
      try {
        const tenantService = createTenantDataService(tenantId);
        const result = await tenantService.getUsersPaginated(page, pageSize, searchTerm, selectedEventId);
        
        setUsersData(result.users);
        setTotalCount(result.totalCount);
        setMigrationNeeded(false);
      } catch (error) {
        console.error('Error fetching users:', error);
        setUsersData([]);
        setTotalCount(0);
        setMigrationNeeded(true);
      } finally {
        setLoading(false);
      }
    };
    
    fetchUsers();
  }, [tenantId, selectedEventId, page, pageSize, searchTerm]);

  // Handler for opening add user modal
  const handleAddUserClick = () => {
    setShowAddModal(true);
    setEditUserId(null);
    setNewUser({ name: '', email: '', mobile: '', guestType: '', status: 1 });
    setFormError('');
  };

  // Handler for edit user
  const handleEditUserClick = (user) => {
    setShowAddModal(true);
    setEditUserId(user.id);
    setNewUser({
      name: user.name || '',
      email: user.email || '',
      mobile: user.mobile || '',
      guestType: user.guestType || '',
      status: user.status !== undefined ? user.status : 1
    });
    setFormError('');
  };

  // Handler for closing modal
  const handleCloseModal = () => {
    setShowAddModal(false);
    setEditUserId(null);
    setNewUser({ name: '', email: '', mobile: '', guestType: '', status: 1 });
    setFormError('');
  };

  // Handler for input change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewUser((prev) => ({ ...prev, [name]: value }));
    setFormError('');
  };

  // Validation helpers
  const validateEmail = (email) => {
    // RFC 5322 Official Standard regex
    return /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(email);
  };
  const validateMobile = (mobile) => {
    // Only 10 digits, mandatory
    return /^\d{10}$/.test(mobile);
  };

  // Bulk row validation
  const validateBulkRow = (row) => {
    const errors = {};
    if (!row.name || !row.name.trim()) errors.name = 'Name is required.';
    if (!row.mobile || !row.mobile.trim()) errors.mobile = 'Mobile is required.';
    else if (!validateMobile(row.mobile.trim())) errors.mobile = 'Invalid mobile.';
    if (row.email && !validateEmail(row.email.trim())) errors.email = 'Invalid email.';
    return errors;
  };

  // Handle Bulk Upload button click
  const handleBulkUploadClick = () => {
    console.log('Bulk Upload Clicked');
    setShowBulkModal(true);
    setBulkRows([]);
    setBulkInvalidCount(0);
    setBulkUploading(false);
  };

  // Handle CSV file input
  const handleBulkFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const rows = results.data.map((row, idx) => {
          // Normalize keys
          const normalized = {
            name: row.name || row.Name || '',
            email: row.email || row.Email || '',
            mobile: row.mobile || row.Mobile || '',
            guestType: row.guestType || row.GuestType || '',
            status: 1
          };
          const errors = validateBulkRow(normalized);
          return {
            row: normalized,
            errors,
            isValid: Object.keys(errors).length === 0,
            originalIdx: idx
          };
        });
        const invalidCount = rows.filter(r => !r.isValid).length;
        setBulkRows(rows);
        setBulkInvalidCount(invalidCount);
      },
      error: () => {
        alert('Failed to parse CSV.');
      }
    });
  };

  // Handle edit in bulk table
  const handleBulkEdit = (idx, field, value) => {
    setBulkRows(prev => {
      const updated = [...prev];
      const rowObj = { ...updated[idx].row, [field]: value };
      const errors = validateBulkRow(rowObj);
      updated[idx] = {
        ...updated[idx],
        row: rowObj,
        errors,
        isValid: Object.keys(errors).length === 0
      };
      const invalidCount = updated.filter(r => !r.isValid).length;
      setBulkInvalidCount(invalidCount);
      return updated;
    });
  };

  // Remove row from bulk table
  const handleBulkRemove = (idx) => {
    setBulkRows(prev => {
      const updated = prev.filter((_, i) => i !== idx);
      const invalidCount = updated.filter(r => !r.isValid).length;
      setBulkInvalidCount(invalidCount);
      return updated;
    });
  };

  // Submit valid rows to Firebase
  const handleBulkSubmit = async () => {
    setBulkUploading(true);
    const validRows = bulkRows.filter(r => r.isValid);
    if (validRows.length === 0) {
      setBulkUploading(false);
      return;
    }
    try {
      const tenantService = createTenantDataService(tenantId);
      
      for (const r of validRows) {
        // Attach selected event id so user is linked to the current event
        const userData = { 
          ...r.row, 
          status: 1, 
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
          eventId: selectedEventId,
          'event-id': selectedEventId
        };
        await tenantService.createUser(userData);
      }
      
      setShowBulkModal(false);
      setBulkRows([]);
      setBulkInvalidCount(0);
      
      // Refresh data
      const result = await tenantService.getUsersPaginated(page, pageSize, searchTerm, selectedEventId);
      setUsersData(result.users);
      setTotalCount(result.totalCount);
      
    } catch (err) {
      alert('Failed to upload users.');
    } finally {
      setBulkUploading(false);
    }
  };

  // Handler for submitting new user or editing user
  const handleAddUserSubmit = async (e) => {
    e.preventDefault();
    // Validation
    if (!newUser.name.trim()) {
      setFormError('Name is required.');
      return;
    }
    if (!newUser.mobile.trim()) {
      setFormError('Mobile number is required.');
      return;
    }
    if (!validateMobile(newUser.mobile.trim())) {
      setFormError('Enter a valid 10-digit mobile number.');
      return;
    }
    if (newUser.email && !validateEmail(newUser.email.trim())) {
      setFormError('Enter a valid email address.');
      return;
    }
    setAdding(true);
    try {
      const tenantService = createTenantDataService(tenantId);
      
      if (editUserId) {
        // Edit user
        await tenantService.updateUser(editUserId, newUser);
      } else {
        // Add user
        // Ensure the created user is linked to current event and tenant
        const userData = { 
          ...newUser, 
          status: 1, 
          id: Date.now().toString(), 
          eventId: selectedEventId,
          'event-id': selectedEventId
        };
        await tenantService.createUser(userData);
      }
      
      setShowAddModal(false);
      setEditUserId(null);
      setNewUser({ name: '', email: '', mobile: '', guestType: '', status: 1 });
      
      // Refresh data
      const result = await tenantService.getUsersPaginated(page, pageSize, searchTerm, selectedEventId);
      setUsersData(result.users);
      setTotalCount(result.totalCount);
      
    } catch (err) {
      setFormError(editUserId ? 'Failed to update user.' : 'Failed to add user.');
    } finally {
      setAdding(false);
    }
  };

  // Handler for delete (set status to 0)
  const handleDeleteUser = async (userId) => {
    if (!window.confirm('Are you sure you want to deactivate this user?')) return;
    try {
      const tenantService = createTenantDataService(tenantId);
      await tenantService.deleteUser(userId);
      
      // Refresh data
      const result = await tenantService.getUsersPaginated(page, pageSize, searchTerm, selectedEventId);
      setUsersData(result.users);
      setTotalCount(result.totalCount);
    } catch (err) {
      alert('Failed to deactivate user.');
    }
  };

  // Handler for QR code modal
  const handleShowQR = (userId) => {
    setQrUserId(userId);
    setShowQRModal(true);
  };
  const handleCloseQR = () => {
    setShowQRModal(false);
    setQrUserId(null);
  };

  const handleMigrateData = async () => {
    if (!tenantId) return;
    
    try {
      setLoading(true);
      const tenantService = createTenantDataService(tenantId);
      await tenantService.migrateExistingData();
      
      // Refresh data after migration
      const result = await tenantService.getUsersPaginated(page, pageSize, searchTerm, selectedEventId);
      setUsersData(result.users);
      setTotalCount(result.totalCount);
      setMigrationNeeded(false);
    } catch (error) {
      console.error('Error migrating data:', error);
      alert('Failed to migrate data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!selectedEventId) {
    return (
      <div className="users-page">
        <div className="users-no-event">
          <div style={{ fontSize: 48, color: '#9ca3af', marginBottom: 20 }}><i className="fas fa-calendar-times"></i></div>
          <h3 style={{ fontSize: '1.5rem', fontWeight: 600, color: '#4b5563', margin: '0 0 8px 0' }}>No Event Selected</h3>
          <p style={{ fontSize: '1rem', color: '#6b7280', maxWidth: 400, margin: 0 }}>Please select an event from the header dropdown to view and manage users.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="users-page">
      {migrationNeeded && (
        <div className="users-migration-banner">
          <div style={{ fontSize: 28, color: '#ea580c' }}><i className="fas fa-database"></i></div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#9a3412', margin: '0 0 8px 0' }}>Data Migration Required</h3>
            <p style={{ color: '#9a3412', marginBottom: 16 }}>Your existing users data needs to be migrated to the new tenant-based system. This is a one-time process.</p>
            <button type="button" onClick={handleMigrateData} className="users-pagination-btn" style={{ background: 'linear-gradient(to right, #ea580c, #dc2626)', color: '#fff', border: 'none' }} disabled={loading}>
              {loading ? 'Migrating...' : <><i className="fas fa-arrow-right" style={{ marginRight: 8 }}></i>Migrate Users Data Now</>}
            </button>
          </div>
        </div>
      )}

      <div className="users-toolbar">
        <h1 style={{ fontSize: '2rem', fontWeight: 700, margin: 0 }}>Admin Dashboard</h1>
        <div className="users-actions">
          <button type="button" className="users-pagination-btn" onClick={handleBulkUploadClick}>Bulk Upload CSV</button>
          <button type="button" className="users-pagination-btn" style={{ background: '#2563eb', color: '#fff', border: 'none' }} onClick={handleAddUserClick}>Add User</button>
        </div>
      </div>
      <div className="users-search-row">
        <input
          type="text"
          placeholder="Search users..."
          value={searchTerm}
          onChange={e => { setSearchTerm(e.target.value); setPage(1); }}
          className="users-search-input"
        />
      </div>
      <div className="users-table-wrap">
        <table className="users-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Mobile</th>
              <th>Guest Type</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" style={{ textAlign: 'center' }}>Loading...</td></tr>
            ) : usersData.length === 0 ? (
              <tr><td colSpan="5" style={{ textAlign: 'center' }}>No users found</td></tr>
            ) : (
              usersData.map((user, idx) => (
                <tr key={user.id || idx}>
                  <td data-label="Name">{user.name}</td>
                  <td data-label="Email">{user.email}</td>
                  <td data-label="Mobile">{user.mobile}</td>
                  <td data-label="Guest Type">{user.guestType}</td>
                  <td data-label="Actions" className="users-actions-cell">
                    <button type="button" className="users-btn-icon primary" title="Edit" onClick={() => handleEditUserClick(user)}>
                      <span className="material-icons" style={{ fontSize: 20 }} aria-hidden>edit</span>
                      <span className="sr-only">Edit</span>
                    </button>
                    <button type="button" className="users-btn-icon primary" title="QR Code" onClick={() => handleShowQR(user.id)}>
                      <span className="material-icons" style={{ fontSize: 20 }} aria-hidden>qr_code_2</span>
                      <span className="sr-only">QR</span>
                    </button>
                    <button type="button" className="users-btn-icon danger" title="Delete" onClick={() => handleDeleteUser(user.id)}>
                      <span className="material-icons" style={{ fontSize: 20 }} aria-hidden>delete</span>
                      <span className="sr-only">Delete</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <div className="users-pagination">
          <div style={{ padding: '6px 0' }}>
            {totalCount > 0 ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, totalCount)} of ${totalCount}` : '0–0 of 0'}
          </div>
          <div className="users-pagination-controls">
            <button type="button" className="users-pagination-btn" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1 || loading}>Prev</button>
            <span>Page {page}</span>
            <button type="button" className="users-pagination-btn" onClick={() => setPage(p => (p * pageSize < totalCount ? p + 1 : p))} disabled={page * pageSize >= totalCount || loading}>Next</button>
            <span style={{ marginLeft: 16 }}>Rows per page:</span>
            <select style={{ border: '1px solid #d1d5db', padding: '6px 8px', borderRadius: 6, background: '#fff' }} value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }} disabled={loading}>
              {[5, 10, 20, 50].map(sz => <option key={sz} value={sz}>{sz}</option>)}
            </select>
          </div>
        </div>
      </div>

      {showAddModal && (
        <div className="users-modal-overlay">
          <div className="users-modal-content">
            <h2 style={{ margin: '0 0 16px 0', fontSize: '1.5rem', fontWeight: 600 }}>{editUserId ? 'Edit User' : 'Add User'}</h2>
            <form onSubmit={handleAddUserSubmit} autoComplete="off">
              <label className="users-form-group">
                Name:
                <input name="name" value={newUser.name} onChange={handleInputChange} required />
              </label>
              <label className="users-form-group">
                Email:
                <input name="email" type="email" value={newUser.email} onChange={handleInputChange} />
              </label>
              <label className="users-form-group">
                Mobile:
                <input name="mobile" value={newUser.mobile} onChange={handleInputChange} required pattern="^\d{10}$" maxLength="10" />
              </label>
              <label className="users-form-group">
                Guest Type:
                <input name="guestType" value={newUser.guestType} onChange={handleInputChange} />
              </label>
              {formError && <div className="users-error-text">{formError}</div>}
              <div className="users-form-actions">
                <button type="button" className="users-pagination-btn" onClick={handleCloseModal} disabled={adding}>Cancel</button>
                <button type="submit" className="users-pagination-btn" style={{ background: '#2563eb', color: '#fff', border: 'none' }} disabled={adding}>{adding ? (editUserId ? 'Saving...' : 'Adding...') : (editUserId ? 'Save Changes' : 'Add User')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBulkModal && (
        <div className="users-modal-overlay">
          <div className="users-modal-content users-bulk-modal">
            <h2 style={{ margin: '0 0 16px 0', fontSize: '1.5rem', fontWeight: 600 }}>Bulk Upload Users (CSV)</h2>
            {bulkRows.length === 0 ? (
              <>
                <input style={{ marginBottom: 16, display: 'block' }} type="file" accept=".csv" onChange={handleBulkFileChange} />
                <div style={{ color: '#4b5563', fontSize: 14, marginBottom: 8 }}>CSV columns: <b>name</b>, <b>email</b>, <b>mobile</b>, <b>guestType</b></div>
                <div className="users-form-actions" style={{ marginTop: 24 }}>
                  <button type="button" className="users-pagination-btn" onClick={() => setShowBulkModal(false)} disabled={bulkUploading}>Cancel</button>
                </div>
              </>
            ) : (
              <>
                <div style={{ marginBottom: 8, fontWeight: 500 }}>
                  {bulkInvalidCount > 0 ? (
                    <span className="users-error-text" style={{ margin: 0 }}>{bulkInvalidCount} invalid record{bulkInvalidCount > 1 ? 's' : ''} (highlighted below)</span>
                  ) : (
                    <span style={{ color: '#059669' }}>All records valid</span>
                  )}
                </div>
                <div className="users-bulk-table-wrap">
                  <table className="users-bulk-table">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Mobile</th>
                        <th>Guest Type</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bulkRows.map((r, idx) => (
                        <tr key={idx} className={r.isValid ? '' : 'invalid'}>
                          <td>
                            <input type="text" value={r.row.name} onChange={e => handleBulkEdit(idx, 'name', e.target.value)} className={r.errors.name ? 'error' : ''} />
                            {r.errors.name && <div className="cell-error">{r.errors.name}</div>}
                          </td>
                          <td>
                            <input type="email" value={r.row.email} onChange={e => handleBulkEdit(idx, 'email', e.target.value)} className={r.errors.email ? 'error' : ''} />
                            {r.errors.email && <div className="cell-error">{r.errors.email}</div>}
                          </td>
                          <td>
                            <input type="text" value={r.row.mobile} onChange={e => handleBulkEdit(idx, 'mobile', e.target.value)} className={r.errors.mobile ? 'error' : ''} maxLength={10} />
                            {r.errors.mobile && <div className="cell-error">{r.errors.mobile}</div>}
                          </td>
                          <td>
                            <input type="text" value={r.row.guestType} onChange={e => handleBulkEdit(idx, 'guestType', e.target.value)} />
                          </td>
                          <td>
                            <button type="button" style={{ background: '#fef2f2', color: '#b91c1c', border: 'none', borderRadius: 6, padding: '6px 14px', fontSize: 14, cursor: 'pointer' }} onClick={() => handleBulkRemove(idx)}>Remove</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="users-form-actions" style={{ marginTop: 16 }}>
                  <button type="button" className="users-pagination-btn" onClick={() => setShowBulkModal(false)} disabled={bulkUploading}>Cancel</button>
                  <button type="button" className="users-pagination-btn" style={{ background: '#2563eb', color: '#fff', border: 'none' }} onClick={handleBulkSubmit} disabled={bulkUploading || bulkRows.filter(r => r.isValid).length === 0}>
                    {bulkUploading ? 'Uploading...' : `Save ${bulkRows.filter(r => r.isValid).length} Valid User(s)`}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {showQRModal && (
        <div className="users-modal-overlay">
          <div className="users-modal-content" style={{ minWidth: 320, textAlign: 'center' }}>
            <h2 style={{ margin: '0 0 16px 0', fontSize: '1.5rem', fontWeight: 600 }}>User QR Code</h2>
            <div style={{ margin: '20px 0', position: 'relative', display: 'inline-block', width: 200, height: 200 }}>
              {qrUserId && (
                <>
                  <QRCodeCanvas value={qrUserId} size={200} style={{ display: 'block' }} />
                  <img
                    src={require('./assets/logo.jpeg')}
                    alt="Logo"
                    style={{
                      position: 'absolute',
                      top: '50%',
                      left: '50%',
                      transform: 'translate(-50%, -50%)',
                      width: 44,
                      height: 44,
                      borderRadius: 8,
                      objectFit: 'contain',
                      background: '#fff',
                      padding: 2,
                      boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                      zIndex: 2
                    }}
                  />
                </>
              )}
            </div>
            <div className="users-form-actions">
              <button type="button" className="users-pagination-btn" onClick={handleCloseQR}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
