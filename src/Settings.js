import React, { useState, useRef } from 'react';
import { useTenant } from './TenantContext';
import { uploadTenantLogo } from './services/TenantSettingsService';
import defaultLogo from './assets/logo.jpeg';

export default function Settings() {
  const { tenantId, tenantLogoUrl, refreshTenantInfo } = useTenant();
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState({ type: null, text: null });
  const fileInputRef = useRef(null);
  const displayLogo = tenantLogoUrl || defaultLogo;

  const handleFileChange = async (e) => {
    const file = e.target?.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setMessage({ type: 'error', text: 'Please select an image file (PNG, JPEG, etc.).' });
      return;
    }
    if (!tenantId) { setMessage({ type: 'error', text: 'Tenant not found.' }); return; }
    setMessage({ type: null, text: null });
    setUploading(true);
    try {
      await uploadTenantLogo(tenantId, file);
      await refreshTenantInfo();
      setMessage({ type: 'success', text: 'Logo uploaded successfully. It will appear in the header.' });
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || err?.code || 'Failed to upload logo. Please try again.' });
    } finally { setUploading(false); }
  };

  return (
    <div className="w-full min-w-0 space-y-6">
      {/* Page header */}
      <div className="min-w-0">
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Manage your tenant configuration</p>
      </div>

      {/* Logo card */}
      <div className="card w-full min-w-0 p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-50">
            <svg className="h-5 w-5 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">Tenant Logo</h2>
            <p className="text-xs text-slate-500">Displayed in the sidebar and header</p>
          </div>
        </div>

        <p className="mb-5 text-sm text-slate-500">
          Upload your organisation's logo. A new upload replaces the current one — only one logo is stored per tenant.
        </p>

        <div className="flex flex-col items-stretch gap-6 sm:flex-row sm:flex-wrap sm:items-center">
          {/* Logo preview */}
          <div className="mx-auto h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-2 border-slate-100 bg-slate-50 shadow-sm sm:mx-0">
            <img src={displayLogo} alt="Tenant logo" className="h-full w-full object-cover" />
          </div>

          {/* Upload area */}
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary w-full sm:w-auto"
            >
              {uploading ? (
                <>
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Uploading…
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  Upload Logo
                </>
              )}
            </button>
            <p className="text-xs text-slate-400 mt-2">PNG, JPG, SVG — recommended 256×256px or larger</p>
          </div>
        </div>

        {/* Feedback message */}
        {message.text && (
          <div className={`mt-4 ${message.type === 'error' ? 'alert-error' : 'alert-success'}`}>
            <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              {message.type === 'error'
                ? <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                : <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              }
            </svg>
            <span className="text-sm">{message.text}</span>
            <button type="button" onClick={() => setMessage({ type: null, text: null })} className="ml-auto text-current opacity-60 hover:opacity-100 transition-opacity">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
