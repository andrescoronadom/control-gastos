import { useCallback, useEffect, useRef, useState } from 'react';

function readStoredDraft<T>(storageKey: string): T | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeStoredDraft<T>(storageKey: string, value: T): void {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    // Silencioso si el almacenamiento está restringido o lleno.
  }
}

function removeStoredDraft(storageKey: string): void {
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // Ignorar error de almacenamiento.
  }
}

export function useFormDraft<T>(
  key: string,
  value: T,
  enabled: boolean,
  onRestore: (draft: T) => void,
) {
  const storageKey = `draft:${key}`;
  const [restored, setRestored] = useState(false);
  const didCheckMount = useRef(false);
  const suppressNextSave = useRef(false);
  const onRestoreRef = useRef(onRestore);
  onRestoreRef.current = onRestore;

  useEffect(() => {
    if (!enabled || didCheckMount.current) {
      return;
    }
    didCheckMount.current = true;
    const saved = readStoredDraft<T>(storageKey);
    if (saved) {
      suppressNextSave.current = true;
      setRestored(true);
      onRestoreRef.current(saved);
    }
  }, [enabled, storageKey]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    if (suppressNextSave.current) {
      suppressNextSave.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      writeStoredDraft(storageKey, value);
    }, 400);

    return () => window.clearTimeout(timer);
  }, [enabled, storageKey, value]);

  const clear = useCallback(() => {
    suppressNextSave.current = true;
    removeStoredDraft(storageKey);
    setRestored(false);
  }, [storageKey]);

  const discard = useCallback(
    (fallbackValue: T) => {
      suppressNextSave.current = true;
      removeStoredDraft(storageKey);
      setRestored(false);
      onRestoreRef.current(fallbackValue);
    },
    [storageKey],
  );

  return { restored, clear, discard };
}
