import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { initTheme } from './useTheme.js';
import { ensureCatalog } from './catalog.js';
import { ensureRatings } from './api.js';
import { countVisit } from './analytics.js';
import './index.css';

// Set the theme before the first paint so there's no flash of the wrong one.
initTheme();

// Kick off the index and the baked ratings immediately — both are small and
// both are wanted on the first screen, so don't wait for React to mount.
ensureCatalog();
ensureRatings();

// Anonymous visit count (off until VITE_GOATCOUNTER is set — see analytics.js).
countVisit();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
