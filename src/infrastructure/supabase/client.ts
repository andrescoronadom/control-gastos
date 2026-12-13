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
        config: { url: envUrl, anonKey: envKey, source: 'env' },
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
        config: { url: localUrl, anonKey: localKey, source: 'settings' },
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

  const cleanUrl = url.trim().replace(/\/+$/, '');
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
