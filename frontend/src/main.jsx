import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { initTheme } from './useTheme.js';
import { ensureCatalog } from './catalog.js';
import { ensureRatings } from './api.js';
import { countVisit } from './analytics.js';
// Fonts are self-hosted (OFL-licensed, bundled by Vite) so no visitor data
// goes to Google Fonts. Latin subset only — that's all the UI uses.
import '@fontsource/space-grotesk/latin-400.css';
import '@fontsource/space-grotesk/latin-500.css';
import '@fontsource/space-grotesk/latin-600.css';
import '@fontsource/space-grotesk/latin-700.css';
import '@fontsource/dm-mono/latin-400.css';
import '@fontsource/dm-mono/latin-500.css';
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
