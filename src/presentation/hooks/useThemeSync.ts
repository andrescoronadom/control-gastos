import { useEffect } from 'react';
import { useSettings } from './useSettings';

export type ThemeMode = 'light' | 'dark' | 'system';

export function resolveThemeMode(mode: ThemeMode = 'light'): 'light' | 'dark' {
  if (mode === 'dark' || mode === 'light') {
    return mode;
  }
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }
  return 'light';
}

export function applyThemeToDocument(mode: ThemeMode = 'light'): 'light' | 'dark' {
  const resolved = resolveThemeMode(mode);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = resolved;
  }
  return resolved;
}

/**
 * Sincroniza `settings.themeMode` (`light | dark | system`) con `<html data-theme="...">`.
 */
export function useThemeSync(): void {
  const { settings } = useSettings();
  const mode: ThemeMode = settings.themeMode ?? 'light';

  useEffect(() => {
    applyThemeToDocument(mode);

    if (
      mode !== 'system' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => {
      applyThemeToDocument('system');
    };
    media.addEventListener?.('change', listener);
    return () => {
      media.removeEventListener?.('change', listener);
    };
  }, [mode]);
}
