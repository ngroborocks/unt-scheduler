// Anonymous visit counting via GoatCounter (https://www.goatcounter.com):
// no cookies, no IP addresses stored, no third-party script — just one tiny
// image request per page load. Counts two things:
//   "/"             every visit
//   "first-visit"   once per browser, the first time someone opens the site
//
// Off unless VITE_GOATCOUNTER is set (frontend/.env.production), and never
// counts local runs (localhost/127.0.0.1) or browsers with Do Not Track on.

import { STATIC_SITE } from './api.js';

const CODE = import.meta.env?.VITE_GOATCOUNTER || '';
const SEEN_KEY = 'unt_visited';

function enabled() {
  if (!STATIC_SITE || !/^[a-z0-9-]+$/i.test(CODE)) return false;
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return false;
  if (navigator.doNotTrack === '1' || window.doNotTrack === '1') return false;
  return true;
}

function hit(path, title, event) {
  const q = new URLSearchParams({ p: path, t: title, rnd: Math.random().toString(36).slice(2) });
  if (event) q.set('e', 'true');
  if (!event && document.referrer) q.set('r', document.referrer);
  new Image().src = `https://${CODE}.goatcounter.com/count?${q}`;
}

// For the UI: say so when counting is on.
export const COUNTING = (() => { try { return enabled(); } catch { return false; } })();

export function countVisit() {
  if (!enabled()) return;
  try {
    hit('/', 'UNT Schedule Builder', false);
    let first = false;
    try { first = localStorage.getItem(SEEN_KEY) !== '1'; localStorage.setItem(SEEN_KEY, '1'); } catch {}
    if (first) hit('first-visit', 'First-time visitor', true);
  } catch { /* counting must never break the site */ }
}
