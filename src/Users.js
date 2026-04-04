import { useEffect, useState } from 'react';
import { useTenant } from './TenantContext';
import { createTenantDataService } from './services/TenantDataService';
import { QRCodeCanvas } from 'qrcode.react';
import Papa from 'papaparse';

export default function Users() {
  const { tenantId, selectedEventId } = useTenant();
  const [usersData, setUsersData] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUser, setNewUser] = useState({ name: '', email: '', mobile: '', guestType: '', status: 1 });
  const [formError, setFormError] = useState('');
  const [adding, setAdding] = useState(false);
  const [editUserId, setEditUserId] = useState(null);
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrUserId, setQrUserId] = useState(null);
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkInvalidCount, setBulkInvalidCount] = useState(0);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [migrationNeeded, setMigrationNeeded] = useState(false);

  useEffect(() => {
    if (!tenantId || !selectedEventId) return;
    createTenantDataService(tenantId).getUsers(selectedEventId)
      .then(u => { setTotalCount(u.length); setMigrationNeeded(false); })
      .catch(() => { setTotalCount(0); setMigrationNeeded(true); });
  }, [tenantId, selectedEventId]);

  useEffect(() => {
    if (!tenantId || !selectedEventId) return;
    setLoading(true);
    createTenantDataService(tenantId).getUsersPaginated(page, pageSize, searchTerm, selectedEventId)
      .then(res => { setUsersData(res.users); setTotalCount(res.totalCount); setMigrationNeeded(false); })
      .catch(() => { setUsersData([]); setTotalCount(0); setMigrationNeeded(true); })
      .finally(() => setLoading(false));
  }, [tenantId, selectedEventId, page, pageSize, searchTerm]);

  const validateEmail = e => /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(e);
  const validateMobile = m => /^\d{10}$/.test(m);

  const validateBulkRow = row => {
    const e = {};
    if (!row.name?.trim()) e.name = 'Name required.';
    if (!row.mobile?.trim()) e.mobile = 'Mobile required.';
    else if (!validateMobile(row.mobile.trim())) e.mobile = 'Invalid mobile.';
    if (row.email && !validateEmail(row.email.trim())) e.email = 'Invalid email.';
    return e;
  };

  const refreshData = async () => {
    const res = await createTenantDataService(tenantId).getUsersPaginated(page, pageSize, searchTerm, selectedEventId);
    setUsersData(res.users); setTotalCount(res.totalCount);
  };

  const handleAddUserSubmit = async e => {
    e.preventDefault();
    if (!newUser.name.trim()) { setFormError('Name is required.'); return; }
    if (!newUser.mobile.trim()) { setFormError('Mobile number is required.'); return; }
    if (!validateMobile(newUser.mobile.trim())) { setFormError('Enter a valid 10-digit mobile number.'); return; }
    if (newUser.email && !validateEmail(newUser.email.trim())) { setFormError('Enter a valid email address.'); return; }
    setAdding(true);
    try {
      const svc = createTenantDataService(tenantId);
      if (editUserId) { await svc.updateUser(editUserId, newUser); }
      else { await svc.createUser({ ...newUser, status: 1, id: Date.now().toString(), eventId: selectedEventId, 'event-id': selectedEventId }); }
      setShowAddModal(false); setEditUserId(null);
      setNewUser({ name: '', email: '', mobile: '', guestType: '', status: 1 });
      await refreshData();
    } catch { setFormError(editUserId ? 'Failed to update user.' : 'Failed to add user.'); }
    finally { setAdding(false); }
  };

  const handleDeleteUser = async userId => {
    if (!window.confirm('Deactivate this user?')) return;
    try { await createTenantDataService(tenantId).deleteUser(userId); await refreshData(); }
    catch { alert('Failed to deactivate user.'); }
  };

  const handleBulkFileChange = e => {
    const file = e.target.files[0]; if (!file) return;
    Papa.parse(file, {
      header: true, skipEmptyLines: true,
      complete: results => {
        const rows = results.data.map((row, idx) => {
          const norm = { name: row.name || row.Name || '', email: row.email || row.Email || '', mobile: row.mobile || row.Mobile || '', guestType: row.guestType || row.GuestType || '', status: 1 };
          const errors = validateBulkRow(norm);
          return { row: norm, errors, isValid: Object.keys(errors).length === 0, originalIdx: idx };
        });
        setBulkRows(rows); setBulkInvalidCount(rows.filter(r => !r.isValid).length);
      },
      error: () => alert('Failed to parse CSV.'),
    });
  };

  const handleBulkEdit = (idx, field, value) => {
    setBulkRows(prev => {
      const updated = [...prev];
      const rowObj = { ...updated[idx].row, [field]: value };
      const errors = validateBulkRow(rowObj);
      updated[idx] = { ...updated[idx], row: rowObj, errors, isValid: Object.keys(errors).length === 0 };
      setBulkInvalidCount(updated.filter(r => !r.isValid).length);
      return updated;
    });
  };

  const handleBulkSubmit = async () => {
    setBulkUploading(true);
    const valid = bulkRows.filter(r => r.isValid);
    if (!valid.length) { setBulkUploading(false); return; }
    try {
      const svc = createTenantDataService(tenantId);
      for (const r of valid) await svc.createUser({ ...r.row, status: 1, id: Date.now().toString() + Math.random().toString(36).substr(2, 9), eventId: selectedEventId, 'event-id': selectedEventId });
      setShowBulkModal(false); setBulkRows([]); setBulkInvalidCount(0); await refreshData();
    } catch { alert('Failed to upload users.'); }
    finally { setBulkUploading(false); }
  };

  const handleMigrateData = async () => {
    setLoading(true);
    try { await createTenantDataService(tenantId).migrateExistingData(); await refreshData(); setMigrationNeeded(false); }
    catch { alert('Failed to migrate data.'); }
    finally { setLoading(false); }
  };

  const openAddModal = () => { setShowAddModal(true); setEditUserId(null); setNewUser({ name: '', email: '', mobile: '', guestType: '', status: 1 }); setFormError(''); };
  const openEditModal = u => { setShowAddModal(true); setEditUserId(u.id); setNewUser({ name: u.name || '', email: u.email || '', mobile: u.mobile || '', guestType: u.guestType || '', status: u.status ?? 1 }); setFormError(''); };

  if (!selectedEventId) {
    return (
      <div>
        <h1 className="page-title mb-5">Users</h1>
        <div className="flex flex-col items-center text-center px-6 py-16 bg-white rounded-2xl border-2 border-dashed border-slate-200">
          <div className="w-14 h-14 bg-slate-100 rounded-xl flex items-center justify-center mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
          </div>
          <h3 className="text-base font-semibold text-slate-600 mb-1.5">No Event Selected</h3>
          <p className="text-[13px] text-slate-400 m-0">Select an event from the header dropdown to manage users.</p>
        </div>
      </div>
    );
  }

  const totalPages = Math.ceil(totalCount / pageSize);

  return (
    <div className="space-y-5">
      {migrationNeeded && (
        <div className="alert-warning">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
          <div className="flex-1">
            <p className="font-semibold mb-1">Data Migration Required</p>
            <p className="text-[13px] mb-2.5">Migrate your user data to the new tenant system (one-time process).</p>
            <button onClick={handleMigrateData} disabled={loading} className="btn-primary btn-sm">{loading ? 'Migrating…' : 'Migrate Now'}</button>
          </div>
        </div>
      )}

      {/* Page header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">Users</h1>
          <p className="page-subtitle">{totalCount > 0 ? `${totalCount} registered user${totalCount !== 1 ? 's' : ''}` : 'No users registered'}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => { setShowBulkModal(true); setBulkRows([]); setBulkInvalidCount(0); }} className="btn-secondary">
            <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
            Bulk Upload
          </button>
          <button onClick={openAddModal} className="btn-primary">
            <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><line x1="19" y1="8" x2="19" y2="14" /><line x1="22" y1="11" x2="16" y2="11" /></svg>
            Add User
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <span className="absolute left-3 top-1/2 flex -translate-y-1/2 text-slate-400">
          <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
        </span>
        <input type="text" placeholder="Search users by name, email, mobile…" value={searchTerm}
          onChange={e => { setSearchTerm(e.target.value); setPage(1); }} className="input pl-9" />
      </div>

      {/* Table card */}
      <div className="card overflow-hidden">
        <div className="table-wrap">
          <table className="data-table data-table--wide">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Mobile</th>
                <th>Guest Type</th>
                <th className="whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-400 text-sm">Loading…</td></tr>
              ) : usersData.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-400 text-sm">No users found</td></tr>
              ) : usersData.map((user, idx) => (
                <tr key={user.id || idx}>
                  <td className="font-semibold text-slate-900">{user.name}</td>
                  <td className="text-slate-500">{user.email || '—'}</td>
                  <td className="font-mono text-[13px] text-slate-700">{user.mobile}</td>
                  <td>
                    {user.guestType
                      ? <span className="inline-flex items-center px-2.5 py-0.5 bg-slate-100 text-slate-600 rounded-full text-xs font-medium">{user.guestType}</span>
                      : <span className="text-slate-300">—</span>}
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <div className="flex items-center justify-end gap-0.5">
                      <button type="button" onClick={() => openEditModal(user)} title="Edit"
                        className="flex size-9 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-100">
                        <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                      </button>
                      <button type="button" onClick={() => { setQrUserId(user.id); setShowQRModal(true); }} title="QR Code"
                        className="flex size-9 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-slate-500 transition-colors hover:bg-slate-100">
                        <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3zm3 3h3v3h-3zm0-3h3" /></svg>
                      </button>
                      <button type="button" onClick={() => handleDeleteUser(user.id)} title="Delete"
                        className="flex size-9 cursor-pointer items-center justify-center rounded-lg border-0 bg-transparent text-red-500 transition-colors hover:bg-red-50">
                        <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" /><path d="M10 11v6M14 11v6" /><path d="M9 6V4a1 1 0 011-1h4a1 1 0 011 1v2" /></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 bg-slate-50">
          <span className="text-[13px] text-slate-500">
            {totalCount > 0 ? `${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, totalCount)} of ${totalCount}` : '0 results'}
          </span>
          <div className="flex items-center gap-1.5">
            <button className="btn-secondary btn-sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1 || loading}>
              <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="15 18 9 12 15 6" /></svg>
            </button>
            <span className="min-w-[60px] text-center text-[13px] text-slate-700">Page {page} / {totalPages || 1}</span>
            <button className="btn-secondary btn-sm" onClick={() => setPage(p => p * pageSize < totalCount ? p + 1 : p)} disabled={page * pageSize >= totalCount || loading}>
              <svg className="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><polyline points="9 18 15 12 9 6" /></svg>
            </button>
            <select className="input w-auto text-[13px] py-1 px-2" value={pageSize} onChange={e => { setPageSize(Number(e.target.value)); setPage(1); }} disabled={loading}>
              {[5, 10, 20, 50].map(s => <option key={s} value={s}>{s} / page</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {showAddModal && (
        <div className="modal-backdrop">
          <div className="modal-box">
            <div className="modal-header">
              <h2 className="text-base font-bold text-slate-900 m-0">{editUserId ? 'Edit User' : 'Add New User'}</h2>
              <button type="button" onClick={() => { setShowAddModal(false); setEditUserId(null); }} className="btn-icon btn-ghost">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            <form onSubmit={handleAddUserSubmit} autoComplete="off">
              <div className="modal-body space-y-4">
                {[
                  { label: 'Name', key: 'name', type: 'text', required: true, placeholder: 'Full name' },
                  { label: 'Email', key: 'email', type: 'email', placeholder: 'user@example.com' },
                  { label: 'Mobile', key: 'mobile', type: 'text', required: true, placeholder: '10-digit number', mono: true },
                  { label: 'Guest Type', key: 'guestType', type: 'text', placeholder: 'e.g. VIP, Regular' },
                ].map(f => (
                  <div key={f.key} className="field-group">
                    <label className="label">{f.label}{f.required && <span className="text-red-500 ml-0.5">*</span>}</label>
                    <input type={f.type} value={newUser[f.key]} placeholder={f.placeholder}
                      onChange={e => { setNewUser(p => ({ ...p, [f.key]: e.target.value })); setFormError(''); }}
                      className={`input${f.mono ? ' font-mono' : ''}`} />
                  </div>
                ))}
                {formError && <div className="alert-error text-[13px]">{formError}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => { setShowAddModal(false); setEditUserId(null); }} disabled={adding} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={adding} className="btn-primary">
                  {adding ? (editUserId ? 'Saving…' : 'Adding…') : (editUserId ? 'Save Changes' : 'Add User')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Upload Modal */}
      {showBulkModal && (
        <div className="modal-backdrop">
          <div className="modal-box max-w-[860px] w-full">
            <div className="modal-header">
              <h2 className="text-base font-bold text-slate-900 m-0">Bulk Upload Users (CSV)</h2>
              <button type="button" onClick={() => setShowBulkModal(false)} disabled={bulkUploading} className="btn-icon btn-ghost">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            <div className="modal-body">
              {bulkRows.length === 0 ? (
                <div className="border-2 border-dashed border-slate-200 rounded-xl px-6 py-10 text-center">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3">
                    <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
                  </svg>
                  <p className="text-[13px] text-slate-500 mb-4">Upload a CSV with columns: <strong>name, email, mobile, guestType</strong></p>
                  <label className="btn-primary cursor-pointer">
                    Choose CSV File
                    <input type="file" accept=".csv" className="hidden" onChange={handleBulkFileChange} />
                  </label>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {bulkInvalidCount > 0
                    ? <div className="alert-error text-[13px]">{bulkInvalidCount} invalid record{bulkInvalidCount > 1 ? 's' : ''} — fix them below.</div>
                    : <div className="alert-success text-[13px]">All {bulkRows.length} records valid and ready to upload.</div>}
                  <div className="max-h-[320px] w-full min-w-0 overflow-auto rounded-lg border border-slate-100">
                    <table className="data-table min-w-[32rem]">
                      <thead>
                        <tr>
                          <th>Name</th><th>Email</th><th>Mobile</th><th>Guest Type</th><th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {bulkRows.map((r, idx) => (
                          <tr key={idx} className={!r.isValid ? 'bg-red-50' : ''}>
                            {['name', 'email', 'mobile', 'guestType'].map(field => (
                              <td key={field} className="px-2 py-1.5">
                                <input value={r.row[field]} onChange={e => handleBulkEdit(idx, field, e.target.value)}
                                  className={`input text-xs py-1 px-2${r.errors[field] ? ' border-red-400' : ''}`} />
                                {r.errors[field] && <p className="text-[11px] text-red-500 mt-0.5 mb-0">{r.errors[field]}</p>}
                              </td>
                            ))}
                            <td className="px-2 py-1.5">
                              <button type="button" className="btn-danger btn-sm"
                                onClick={() => setBulkRows(prev => { const u = prev.filter((_, i) => i !== idx); setBulkInvalidCount(u.filter(r => !r.isValid).length); return u; })}>
                                Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button type="button" onClick={() => setShowBulkModal(false)} disabled={bulkUploading} className="btn-secondary">Cancel</button>
              {bulkRows.length > 0 && (
                <button type="button" onClick={handleBulkSubmit} disabled={bulkUploading || bulkRows.filter(r => r.isValid).length === 0} className="btn-primary">
                  {bulkUploading ? 'Uploading…' : `Upload ${bulkRows.filter(r => r.isValid).length} User(s)`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* QR Modal */}
      {showQRModal && (
        <div className="modal-backdrop">
          <div className="modal-box max-w-[340px]">
            <div className="modal-header">
              <h2 className="text-base font-bold text-slate-900 m-0">User QR Code</h2>
              <button type="button" onClick={() => { setShowQRModal(false); setQrUserId(null); }} className="btn-icon btn-ghost">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
              </button>
            </div>
            <div className="modal-body flex flex-col items-center gap-4">
              {qrUserId && (
                <div className="relative inline-block">
                  <QRCodeCanvas value={qrUserId} size={200} className="block rounded-xl" />
                  <img src={require('./assets/logo.jpeg')} alt="Logo"
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-lg object-contain bg-white p-0.5 shadow-sm" />
                </div>
              )}
              <p className="text-xs text-slate-400 text-center m-0">Scan this QR code at check-in</p>
            </div>
            <div className="modal-footer">
              <button type="button" onClick={() => { setShowQRModal(false); setQrUserId(null); }} className="btn-secondary w-full">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
