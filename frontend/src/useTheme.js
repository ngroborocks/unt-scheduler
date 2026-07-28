import { useCallback, useEffect, useState } from 'react';

// Three states, not two: "system" is the default and tracks the OS setting live
// (so it flips when macOS/Windows switches at sunset). Choosing light or dark
// stamps data-theme on <html>, which overrides the media query in index.css.

const KEY = 'unt_theme';
const MODES = ['system', 'light', 'dark'];

function stored() {
  try {
    const v = localStorage.getItem(KEY);
    return MODES.includes(v) ? v : 'system';
  } catch { return 'system'; }
}

function systemPrefersDark() {
  return !window.matchMedia?.('(prefers-color-scheme: light)').matches;
}

function apply(mode) {
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', mode);
}

export function useTheme() {
  const [mode, setMode] = useState(stored);
  const [systemDark, setSystemDark] = useState(() =>
    typeof window === 'undefined' ? true : systemPrefersDark());

  useEffect(() => {
    apply(mode);
    try { localStorage.setItem(KEY, mode); } catch {}
  }, [mode]);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: light)');
    if (!mq) return;
    const onChange = () => setSystemDark(!mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const isDark = mode === 'system' ? systemDark : mode === 'dark';
  const cycle = useCallback(() => setMode(m => MODES[(MODES.indexOf(m) + 1) % MODES.length]), []);

  return { mode, setMode, cycle, isDark, MODES };
}

// Applied before React mounts so there's no flash of the wrong theme.
export function initTheme() {
  apply(stored());
}
