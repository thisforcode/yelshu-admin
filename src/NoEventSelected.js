import React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

export default function NoEventSelected() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', py: 6, px: 2, bgcolor: 'grey.50', borderRadius: 2, my: 2, border: '2px dashed', borderColor: 'grey.300' }}>
        <Typography variant="h6" sx={{ color: 'text.secondary', mb: 1 }}>No event selected</Typography>
        <Typography color="text.secondary" sx={{ maxWidth: 400 }}>
          Please choose an event from the left to get started.
        </Typography>
      </Box>
    </Box>
  );
}
