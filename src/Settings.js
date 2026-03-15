import React, { useState, useRef } from 'react';
import { useTenant } from './TenantContext';
import { uploadTenantLogo } from './services/TenantSettingsService';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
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
    if (!tenantId) {
      setMessage({ type: 'error', text: 'Tenant not found.' });
      return;
    }
    setMessage({ type: null, text: null });
    setUploading(true);
    try {
      await uploadTenantLogo(tenantId, file);
      await refreshTenantInfo();
      setMessage({ type: 'success', text: 'Logo uploaded to bucket (cropped, compressed). It will appear in the header.' });
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      console.error('Logo upload failed:', err);
      const text = err?.message || err?.code || 'Failed to upload logo. Please try again.';
      setMessage({ type: 'error', text });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 3 }}>
        Settings
      </Typography>
      <Paper sx={{ p: 3, maxWidth: 480 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
          <SettingsOutlined color="action" />
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Tenant logo
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Upload a logo to show in the top-left header. A new upload replaces the current logo (one logo per tenant, no extra storage).
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap', mb: 2 }}>
          <Box
            sx={{
              width: 80,
              height: 80,
              borderRadius: 2,
              overflow: 'hidden',
              border: '1px solid',
              borderColor: 'divider',
              bgcolor: 'grey.100',
            }}
          >
            <img
              src={displayLogo}
              alt="Tenant logo"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </Box>
          <Box>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
            <Button
              variant="contained"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              startIcon={uploading ? <CircularProgress size={18} color="inherit" /> : null}
            >
              {uploading ? 'Uploading…' : 'Upload logo'}
            </Button>
          </Box>
        </Box>
        {message.text && (
          <Alert severity={message.type} onClose={() => setMessage({ type: null, text: null })} sx={{ mt: 2 }}>
            {message.text}
          </Alert>
        )}
      </Paper>
    </Box>
  );
}
