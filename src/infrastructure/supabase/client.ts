import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppSettings } from '../../domain/models/settings';

export type SupabaseConfigSource = 'env' | 'settings' | 'none';

export interface ResolvedSupabaseConfig {
  url: string;
  anonKey: string;
  source: SupabaseConfigSource;
}

export interface SupabaseConfigResolution {
  config: ResolvedSupabaseConfig | null;
  configError: string | null;
}

const clientCache = new Map<string, SupabaseClient>();

export function validateSupabaseCredentials(
  url: string,
  anonKey: string,
): string | null {
  const cleanUrl = url.trim();
  const cleanKey = anonKey.trim();

  if (!cleanUrl || !cleanKey) {
    return 'Ingresa tanto la URL del proyecto como la clave pública (Anon / Publishable Key).';
  }

  let parsed: URL;
  try {
    parsed = new URL(cleanUrl);
  } catch {
    return 'La URL de Supabase debe empezar por https:// (ej. https://xxxx.supabase.co). No pegues aquí una API Key.';
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return 'La URL de Supabase debe empezar por https:// (ej. https://xxxx.supabase.co).';
  }

  if (/^sb_secret_/i.test(cleanKey)) {
    return 'No uses una clave secreta (sb_secret_*) en el navegador. Usa la clave pública (sb_publishable_* o anon key).';
  }

  return null;
}

export function formatSupabaseAuthError(rawMessage: string): string {
  const msg = rawMessage.trim();
  if (!msg) {
    return 'No pudimos autenticar tu cuenta en Supabase.';
  }
  if (/provider is not enabled|unsupported provider/i.test(msg)) {
    return 'Google no está habilitado todavía en Supabase. Actívalo en Authentication → Providers → Google.';
  }
  if (/rate limit/i.test(msg)) {
    return 'Se alcanzó el límite temporal de correos de Supabase. Usa "Continuar con Google" o intenta en unos minutos.';
  }
  if (/invalid login credentials/i.test(msg)) {
    return 'Correo o contraseña incorrectos.';
  }
  if (/email not confirmed/i.test(msg)) {
    return 'Debes confirmar tu correo electrónico antes de iniciar sesión.';
  }
  if (/user already registered/i.test(msg)) {
    return 'Este correo ya está registrado. Usa "Iniciar sesión".';
  }
  return msg;
}

export function normalizeSupabaseUrl(raw: string): string {
  return new URL(raw.trim()).origin;
}

export function parseAllowedEmails(raw?: string): string[] {
  const source = raw ?? import.meta.env.VITE_ALLOWED_EMAILS ?? '';
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of source.split(/[,;\s]+/)) {
    const clean = part.trim().toLowerCase();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }

  return result;
}

export const LOCAL_BYPASS_STORAGE_KEY = 'cf_local_dev_bypass';
export const AUTH_LOCK_EVENT = 'cf:auth-lock';

export function readLocalBypass(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      window.sessionStorage.getItem(LOCAL_BYPASS_STORAGE_KEY) === '1'
    );
  } catch {
    return false;
  }
}

export function enableLocalBypass(): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(LOCAL_BYPASS_STORAGE_KEY, '1');
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

export function lockAppSession(): void {
  try {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(LOCAL_BYPASS_STORAGE_KEY);
      window.dispatchEvent(new Event(AUTH_LOCK_EVENT));
    }
  } catch {
    // Ignore storage failures in restricted contexts
  }
}

export function isEmailAllowed(
  email: string | null | undefined,
  allowedEmails: ReadonlyArray<string>,
): boolean {
  if (allowedEmails.length === 0) {
    return true;
  }
  const clean = email?.trim().toLowerCase();
  if (!clean) {
    return false;
  }
  return allowedEmails.includes(clean);
}

export function resolveSupabaseConfig(
  settings?: Pick<AppSettings, 'supabaseUrl' | 'supabaseAnonKey'>,
  envOverrides?: { url?: string; anonKey?: string },
): SupabaseConfigResolution {
  const envUrl = (
    envOverrides?.url ?? import.meta.env.VITE_SUPABASE_URL ?? ''
  ).trim();
  const envKey = (
    envOverrides?.anonKey ?? import.meta.env.VITE_SUPABASE_ANON_KEY ?? ''
  ).trim();

  let envError: string | null = null;
  if (envUrl || envKey) {
    envError = validateSupabaseCredentials(envUrl, envKey);
    if (!envError) {
      return {
        config: {
          url: normalizeSupabaseUrl(envUrl),
          anonKey: envKey,
          source: 'env',
        },
        configError: null,
      };
    }
  }

  const localUrl = settings?.supabaseUrl?.trim() ?? '';
  const localKey = settings?.supabaseAnonKey?.trim() ?? '';

  if (localUrl || localKey) {
    const localError = validateSupabaseCredentials(localUrl, localKey);
    if (!localError) {
      return {
        config: {
          url: normalizeSupabaseUrl(localUrl),
          anonKey: localKey,
          source: 'settings',
        },
        configError: null,
      };
    }
    return {
      config: null,
      configError: envError ?? localError,
    };
  }

  return {
    config: null,
    configError: envError,
  };
}

export function getSupabaseClient(
  url: string,
  anonKey: string,
): SupabaseClient | null {
  if (validateSupabaseCredentials(url, anonKey) !== null) {
    return null;
  }

  const cleanUrl = normalizeSupabaseUrl(url);
  const cleanKey = anonKey.trim();
  const cacheKey = `${cleanUrl}::${cleanKey}`;

  const existing = clientCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  try {
    const client = createClient(cleanUrl, cleanKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
    clientCache.set(cacheKey, client);
    return client;
  } catch {
    return null;
  }
}
