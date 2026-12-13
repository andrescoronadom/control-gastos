import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppSettings } from '../../domain/models/settings';

export type SupabaseConfigSource = 'env' | 'settings' | 'none';

export interface ResolvedSupabaseConfig {
  url: string;
  anonKey: string;
  source: SupabaseConfigSource;
}

const clientCache = new Map<string, SupabaseClient>();

export function resolveSupabaseConfig(
  settings?: Pick<AppSettings, 'supabaseUrl' | 'supabaseAnonKey'>,
): ResolvedSupabaseConfig | null {
  const envUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
  const envKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }

  const localUrl = settings?.supabaseUrl?.trim();
  const localKey = settings?.supabaseAnonKey?.trim();

  if (localUrl && localKey) {
    return { url: localUrl, anonKey: localKey, source: 'settings' };
  }

  return null;
}

export function getSupabaseClient(
  url: string,
  anonKey: string,
): SupabaseClient {
  const cleanUrl = url.trim().replace(/\/+$/, '');
  const cleanKey = anonKey.trim();
  const cacheKey = `${cleanUrl}::${cleanKey}`;

  const existing = clientCache.get(cacheKey);
  if (existing) {
    return existing;
  }

  const client = createClient(cleanUrl, cleanKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });

  clientCache.set(cacheKey, client);
  return client;
}
