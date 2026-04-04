import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';
import reportWebVitals from './reportWebVitals';

// Import super admin utilities for console debugging (development only)
if (process.env.NODE_ENV === 'development') {
  import('./superAdminConsoleUtils.js').then(() => {
    console.log('Super Admin console utilities loaded. Check window.superAdminUtils');
  });
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

reportWebVitals();
