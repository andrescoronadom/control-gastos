import { describe, expect, it } from 'vitest';
import {
  formatSupabaseAuthError,
  getSupabaseClient,
  isEmailAllowed,
  normalizeSupabaseUrl,
  parseAllowedEmails,
  resolveSupabaseConfig,
  validateSupabaseCredentials,
} from './client';

describe('supabase client validation', () => {
  it('rechaza URLs inválidas y claves secretas sb_secret_* sin lanzar excepciones', () => {
    expect(
      validateSupabaseCredentials('sb_publishable_fake', 'anon-key'),
    ).toMatch(/https:\/\//i);

    expect(
      validateSupabaseCredentials(
        'https://demo-project.supabase.co',
        'sb_secret_fake_key',
      ),
    ).toMatch(/sb_secret_/i);

    expect(
      validateSupabaseCredentials(
        'https://demo-project.supabase.co',
        'sb_publishable_valid_public_key',
      ),
    ).toBeNull();

    expect(getSupabaseClient('not-a-url', 'sb_secret_123')).toBeNull();
  });

  it('resolveSupabaseConfig cae a configuración local válida o expone configError limpio', () => {
    const invalidEnv = resolveSupabaseConfig(undefined, {
      url: 'sb_publishable_wrong',
      anonKey: 'sb_secret_wrong',
    });
    expect(invalidEnv.config).toBeNull();
    expect(invalidEnv.configError).toBeTruthy();

    const fallbackLocal = resolveSupabaseConfig(
      {
        supabaseUrl: 'https://demo-project.supabase.co',
        supabaseAnonKey: 'sb_publishable_ok',
      },
      {
        url: 'not-a-url',
        anonKey: 'sb_publishable_ok',
      },
    );
    expect(fallbackLocal.config).toEqual({
      url: 'https://demo-project.supabase.co',
      anonKey: 'sb_publishable_ok',
      source: 'settings',
    });
    expect(fallbackLocal.configError).toBeNull();
  });

  it('traduce errores comunes de Supabase Auth al español y normaliza sufijos de URL', () => {
    expect(
      normalizeSupabaseUrl('https://demo.supabase.co/rest/v1/'),
    ).toBe('https://demo.supabase.co');

    expect(formatSupabaseAuthError('Unsupported provider: provider is not enabled')).toMatch(
      /Google no está habilitado/i,
    );
    expect(formatSupabaseAuthError('Email rate limit exceeded')).toMatch(
      /límite temporal/i,
    );
    expect(formatSupabaseAuthError('Invalid login credentials')).toMatch(
      /incorrectos/i,
    );
  });

  it('parseAllowedEmails e isEmailAllowed validan lista blanca de correos permitidos', () => {
    expect(parseAllowedEmails('')).toEqual([]);
    expect(
      parseAllowedEmails(' Andres@Gmail.com, otro@empresa.co ; andres@gmail.com '),
    ).toEqual(['andres@gmail.com', 'otro@empresa.co']);

    expect(isEmailAllowed('cualquiera@gmail.com', [])).toBe(true);
    expect(isEmailAllowed('ANDRES@gmail.com', ['andres@gmail.com'])).toBe(true);
    expect(isEmailAllowed('intruso@gmail.com', ['andres@gmail.com'])).toBe(
      false,
    );
    expect(isEmailAllowed(undefined, ['andres@gmail.com'])).toBe(false);
  });
});
