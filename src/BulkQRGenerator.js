import React, { useState } from 'react';
import { useTenant } from './TenantContext';
import { createTenantDataService } from './services/TenantDataService';
import QRCode from 'qrcode';
import logo from './assets/logo.jpeg';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

const BulkQRGenerator = () => {
  const { tenantId, selectedEventId } = useTenant();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [migrationNeeded, setMigrationNeeded] = useState(false);
  const [progress, setProgress] = useState(0);

  const handleGenerateAndDownload = async () => {
    if (!tenantId || !selectedEventId) return;
    setLoading(true); setError(''); setSuccess(''); setProgress(0);
    try {
      const svc = createTenantDataService(tenantId);
      const users = await svc.getUsers(selectedEventId);
      if (users.length === 0) { setError('No users found for the selected event.'); setLoading(false); return; }
      setMigrationNeeded(false);

      const getBase64Logo = (url) =>
        fetch(url).then(r => r.blob()).then(blob => new Promise((res, rej) => {
          const reader = new FileReader();
          reader.onloadend = () => res(reader.result);
          reader.onerror = rej;
          reader.readAsDataURL(blob);
        }));

      const loadLogo = async () => {
        const base64 = await getBase64Logo(logo);
        return new Promise((res, rej) => {
          const img = new window.Image();
          img.onload = () => res(img);
          img.onerror = rej;
          img.src = base64;
        });
      };

      const logoImg = await loadLogo();
      const logoSizeRatio = 0.22;
      const qrSize = 400;
      const zip = new JSZip();

      for (let i = 0; i < users.length; i++) {
        const user = users[i];
        setProgress(Math.round(((i + 1) / users.length) * 100));
        const name = user.name || user.id;
        const maxFontSize = 36; const minFontSize = 16; const padding = 24;
        let fontSize = maxFontSize;
        const tempCtx = document.createElement('canvas').getContext('2d');
        tempCtx.font = `bold ${fontSize}px Arial, sans-serif`;
        let textWidth = tempCtx.measureText(name).width;
        while (textWidth > qrSize - 32 && fontSize > minFontSize) {
          fontSize -= 1;
          tempCtx.font = `bold ${fontSize}px Arial, sans-serif`;
          textWidth = tempCtx.measureText(name).width;
        }
        const nameHeight = fontSize + padding;
        const canvas = document.createElement('canvas');
        canvas.width = qrSize; canvas.height = qrSize + nameHeight;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const qrCanvas = document.createElement('canvas');
        qrCanvas.width = qrSize; qrCanvas.height = qrSize;
        await QRCode.toCanvas(qrCanvas, user.id, { width: qrSize });
        ctx.drawImage(qrCanvas, 0, 0);
        const maxLogoSize = qrSize * logoSizeRatio;
        const logoAspect = logoImg.naturalWidth / logoImg.naturalHeight;
        let drawW, drawH;
        if (logoAspect >= 1) { drawW = maxLogoSize; drawH = maxLogoSize / logoAspect; }
        else { drawH = maxLogoSize; drawW = maxLogoSize * logoAspect; }
        const logoX = (qrSize - drawW) / 2; const logoY = (qrSize - drawH) / 2;
        const radius = Math.min(drawW, drawH) * 0.18;
        ctx.save(); ctx.beginPath();
        ctx.moveTo(logoX + radius, logoY); ctx.lineTo(logoX + drawW - radius, logoY);
        ctx.quadraticCurveTo(logoX + drawW, logoY, logoX + drawW, logoY + radius);
        ctx.lineTo(logoX + drawW, logoY + drawH - radius);
        ctx.quadraticCurveTo(logoX + drawW, logoY + drawH, logoX + drawW - radius, logoY + drawH);
        ctx.lineTo(logoX + radius, logoY + drawH);
        ctx.quadraticCurveTo(logoX, logoY + drawH, logoX, logoY + drawH - radius);
        ctx.lineTo(logoX, logoY + radius); ctx.quadraticCurveTo(logoX, logoY, logoX + radius, logoY);
        ctx.closePath(); ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.95; ctx.fill(); ctx.globalAlpha = 1; ctx.restore();
        ctx.drawImage(logoImg, logoX, logoY, drawW, drawH);
        ctx.save(); ctx.font = `bold ${fontSize}px Arial, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = '#fff'; ctx.fillRect(0, qrSize, qrSize, nameHeight);
        ctx.fillStyle = '#222'; ctx.fillText(name, qrSize / 2, qrSize + padding / 2);
        ctx.restore();
        const base64Data = canvas.toDataURL('image/png').split(',')[1];
        zip.file(`${name}.png`, base64Data, { base64: true });
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      saveAs(zipBlob, 'bulk-qr-codes.zip');
      setSuccess(`Successfully generated ${users.length} QR codes. Download started!`);
    } catch (err) {
      console.error('Error generating QR codes:', err);
      if (err.message?.includes('Failed to fetch users')) {
        setMigrationNeeded(true);
        setError('No tenant data found. Please migrate your data first.');
      } else {
        setError('Failed to generate QR codes. ' + (err.message || ''));
      }
    } finally { setLoading(false); setProgress(0); }
  };

  const handleMigrateData = async () => {
    if (!tenantId) return;
    try {
      setLoading(true); setError('');
      await createTenantDataService(tenantId).migrateExistingData();
      setMigrationNeeded(false);
      setSuccess('Data migrated successfully! You can now generate QR codes.');
    } catch { setError('Failed to migrate data. Please try again.'); }
    finally { setLoading(false); }
  };

  if (!selectedEventId) {
    return (
      <div className="w-full min-w-0 space-y-5">
        <div className="min-w-0">
          <h1 className="page-title">Bulk QR Generator</h1>
          <p className="page-subtitle">Generate QR codes for all event users</p>
        </div>
        <div className="flex w-full min-w-0 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-white px-4 py-16 text-center sm:py-20">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100">
            <svg className="h-8 w-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
          </div>
          <h3 className="mb-1 text-lg font-semibold text-slate-700">No Event Selected</h3>
          <p className="max-w-sm text-sm text-slate-400">Select an event from the header dropdown to generate QR codes for its users.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 space-y-5">
      <div className="min-w-0">
        <h1 className="page-title">Bulk QR Generator</h1>
        <p className="page-subtitle">Generate and download QR codes for all event users as a ZIP file</p>
      </div>

      {/* Migration banner */}
      {migrationNeeded && (
        <div className="alert-warning flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-start sm:gap-4 sm:p-5">
          <svg className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div className="min-w-0 flex-1">
            <p className="mb-1 font-semibold text-amber-800">Data Migration Required</p>
            <p className="mb-3 text-sm text-amber-700">Migrate your user data before generating QR codes (one-time process).</p>
            <button type="button" onClick={handleMigrateData} disabled={loading} className="btn-primary btn-sm w-full sm:w-auto">
              {loading ? 'Migrating…' : 'Migrate Data Now'}
            </button>
          </div>
        </div>
      )}

      {/* Main card */}
      <div className="card w-full min-w-0 p-4 sm:p-6">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-50">
            <svg className="h-7 w-7 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">Generate QR Codes</h2>
            <p className="mt-0.5 text-sm text-slate-500">Each QR code contains the user ID and your tenant logo, packaged as PNG files in a ZIP archive.</p>
          </div>
        </div>

        {/* Progress bar */}
        {loading && progress > 0 && (
          <div className="mb-5">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
              <span>Generating QR codes…</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-primary-500 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        <button
          onClick={handleGenerateAndDownload}
          disabled={loading}
          className="btn-primary btn-lg w-full"
        >
          {loading ? (
            <>
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              {progress > 0 ? `Generating… ${progress}%` : 'Preparing…'}
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Generate & Download All QR Codes
            </>
          )}
        </button>

        {/* Feedback */}
        {error && (
          <div className="alert-error mt-4">
            <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="alert-success mt-4">
            <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            <span>{success}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default BulkQRGenerator;
