import { useCallback, useEffect, useState } from 'react';

export type AppThemePreference = 'dark' | 'light' | 'system';
export type ResolvedAppTheme = 'dark' | 'light';

export const APP_THEME_STORAGE_KEY = 'xstage_app_theme_v1';

function readSystemTheme(): ResolvedAppTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function resolveAppTheme(pref: AppThemePreference): ResolvedAppTheme {
  return pref === 'system' ? readSystemTheme() : pref;
}

export function readStoredAppTheme(): AppThemePreference {
  if (typeof window === 'undefined') return 'dark';
  try {
    const raw = window.localStorage.getItem(APP_THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light' || raw === 'system') return raw;
  } catch {
    // Ignore storage access errors
  }
  return 'dark';
}

export function applyAppThemeToDocument(resolved: ResolvedAppTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.classList.toggle('light', resolved === 'light');
  root.dataset.appTheme = resolved;
  root.style.colorScheme = resolved;
}

export function useAppTheme() {
  const [appThemePref, setAppThemePref] = useState<AppThemePreference>(() =>
    readStoredAppTheme()
  );
  const [resolvedAppTheme, setResolvedAppTheme] = useState<ResolvedAppTheme>(() =>
    resolveAppTheme(readStoredAppTheme())
  );

  // Sync DOM class, dataset, color-scheme, and localStorage on preference change
  useEffect(() => {
    const resolved = resolveAppTheme(appThemePref);
    setResolvedAppTheme(resolved);
    applyAppThemeToDocument(resolved);
    try {
      window.localStorage.setItem(APP_THEME_STORAGE_KEY, appThemePref);
    } catch {
      // Ignore storage quota errors
    }
  }, [appThemePref]);

  // React live to OS theme changes when preference is set to 'system'
  useEffect(() => {
    if (appThemePref !== 'system' || typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const handleChange = () => {
      const next: ResolvedAppTheme = mq.matches ? 'light' : 'dark';
      setResolvedAppTheme(next);
      applyAppThemeToDocument(next);
    };
    handleChange();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, [appThemePref]);

  const setAppTheme = useCallback((next: AppThemePreference) => {
    setAppThemePref(next);
  }, []);

  const toggleAppTheme = useCallback(() => {
    setAppThemePref((prev) => {
      const current = resolveAppTheme(prev);
      return current === 'dark' ? 'light' : 'dark';
    });
  }, []);

  return {
    appThemePref,
    resolvedAppTheme,
    setAppTheme,
    toggleAppTheme,
  };
}
