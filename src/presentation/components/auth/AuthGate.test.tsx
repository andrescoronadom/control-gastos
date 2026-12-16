import type { User } from '@supabase/supabase-js';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CloudSyncContextValue } from '../../../app/cloud-sync-context';
import { AuthGateView, lockAppSession } from './AuthGate';

function makeCloudState(
  overrides: Partial<CloudSyncContextValue> = {},
): CloudSyncContextValue {
  return {
    isConfigured: true,
    configSource: 'env',
    configError: null,
    authLoading: false,
    allowedEmails: [],
    isAuthorized: false,
    user: null,
    status: 'idle',
    lastSyncedAt: undefined,
    lastError: null,
    lastResult: null,
    signInWithGoogle: vi.fn(async () => {}),
    signIn: vi.fn(async () => {}),
    signUp: vi.fn(async () => ({ needsEmailConfirmation: false })),
    signOut: vi.fn(async () => {}),
    syncNow: vi.fn(async () => null),
    ...overrides,
  };
}

describe('AuthGate (acceso obligatorio con Google)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('muestra estado de verificación mientras authLoading=true y oculta el contenido protegido', () => {
    const cloud = makeCloudState({ authLoading: true });
    render(
      <AuthGateView cloud={cloud} onSaveSupabaseConfig={async () => {}}>
        <div>Movimientos secretos</div>
      </AuthGateView>,
    );

    expect(screen.getByText('Verificando tu sesión…')).toBeInTheDocument();
    expect(screen.queryByText('Movimientos secretos')).not.toBeInTheDocument();
  });

  it('bloquea la app sin sesión activa, muestra Continuar con Google y NO ofrece modo local cuando Supabase está configurado', () => {
    const signInWithGoogle = vi.fn(async () => {});
    const cloud = makeCloudState({ signInWithGoogle });

    render(
      <AuthGateView cloud={cloud} onSaveSupabaseConfig={async () => {}}>
        <div>Movimientos secretos</div>
      </AuthGateView>,
    );

    expect(screen.queryByText('Movimientos secretos')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /modo local/i }),
    ).not.toBeInTheDocument();

    const googleBtn = screen.getByRole('button', {
      name: /Continuar con Google/i,
    });
    fireEvent.click(googleBtn);
    expect(signInWithGoogle).toHaveBeenCalledTimes(1);
  });

  it('muestra Acceso restringido cuando el usuario autenticado no está en la lista blanca', () => {
    const signOut = vi.fn(async () => {});
    const cloud = makeCloudState({
      user: { id: 'u1', email: 'intruso@gmail.com' } as User,
      allowedEmails: ['propietario@gmail.com'],
      isAuthorized: false,
      signOut,
    });

    render(
      <AuthGateView cloud={cloud} onSaveSupabaseConfig={async () => {}}>
        <div>Movimientos secretos</div>
      </AuthGateView>,
    );

    expect(screen.queryByText('Movimientos secretos')).not.toBeInTheDocument();
    expect(screen.getByText('Acceso restringido')).toBeInTheDocument();
    expect(screen.getByText('intruso@gmail.com')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Cerrar sesión y cambiar cuenta/i }),
    );
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('permite ingresar a la app cuando el usuario está autenticado y autorizado', () => {
    const cloud = makeCloudState({
      user: { id: 'u1', email: 'propietario@gmail.com' } as User,
      allowedEmails: ['propietario@gmail.com'],
      isAuthorized: true,
    });

    render(
      <AuthGateView cloud={cloud} onSaveSupabaseConfig={async () => {}}>
        <div>Movimientos secretos</div>
      </AuthGateView>,
    );

    expect(screen.getByText('Movimientos secretos')).toBeInTheDocument();
  });

  it('sin Supabase configurado ofrece configurar credenciales o continuar en modo local y bloquea al cerrar sesión', () => {
    const cloud = makeCloudState({ isConfigured: false, configSource: 'none' });
    render(
      <AuthGateView cloud={cloud} onSaveSupabaseConfig={async () => {}}>
        <div>Movimientos locales</div>
      </AuthGateView>,
    );

    expect(screen.queryByText('Movimientos locales')).not.toBeInTheDocument();
    const localBtn = screen.getByRole('button', {
      name: /Continuar en modo local/i,
    });
    fireEvent.click(localBtn);
    expect(screen.getByText('Movimientos locales')).toBeInTheDocument();

    act(() => {
      lockAppSession();
    });
    expect(screen.queryByText('Movimientos locales')).not.toBeInTheDocument();
  });
});
