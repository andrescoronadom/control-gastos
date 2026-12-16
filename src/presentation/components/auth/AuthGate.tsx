import { useState, type ReactNode } from 'react';
import {
  useCloudSync,
  type CloudSyncContextValue,
} from '../../../app/cloud-sync-context';
import { useDatabase } from '../../../app/database-context';
import { AuthGatePage } from '../../pages/AuthGatePage';

const LOCAL_BYPASS_KEY = 'cf_local_dev_bypass';

function readLocalBypass(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      window.sessionStorage.getItem(LOCAL_BYPASS_KEY) === '1'
    );
  } catch {
    return false;
  }
}

export interface AuthGateViewProps {
  cloud: CloudSyncContextValue;
  onSaveSupabaseConfig: (url: string, anonKey: string) => Promise<void>;
  children: ReactNode;
}

export function AuthGateView({
  cloud,
  onSaveSupabaseConfig,
  children,
}: AuthGateViewProps) {
  const [localBypass, setLocalBypass] = useState<boolean>(() => readLocalBypass());

  function handleContinueLocal() {
    try {
      window.sessionStorage.setItem(LOCAL_BYPASS_KEY, '1');
    } catch {
      // Ignore storage failures in restricted contexts
    }
    setLocalBypass(true);
  }

  // Cuando Supabase está configurado, el acceso con cuenta de Google es obligatorio.
  if (cloud.isConfigured) {
    if (cloud.authLoading) {
      return (
        <AuthGatePage
          mode="loading"
          lastError={cloud.lastError}
          configError={cloud.configError}
          onGoogleSignIn={cloud.signInWithGoogle}
          onEmailSignIn={cloud.signIn}
          onSignOut={cloud.signOut}
          onSaveSupabaseConfig={onSaveSupabaseConfig}
        />
      );
    }

    if (!cloud.user) {
      return (
        <AuthGatePage
          mode="login"
          lastError={cloud.lastError}
          configError={cloud.configError}
          onGoogleSignIn={cloud.signInWithGoogle}
          onEmailSignIn={cloud.signIn}
          onSignOut={cloud.signOut}
          onSaveSupabaseConfig={onSaveSupabaseConfig}
        />
      );
    }

    if (!cloud.isAuthorized) {
      return (
        <AuthGatePage
          mode="unauthorized"
          userEmail={cloud.user.email}
          lastError={cloud.lastError}
          configError={cloud.configError}
          onGoogleSignIn={cloud.signInWithGoogle}
          onEmailSignIn={cloud.signIn}
          onSignOut={cloud.signOut}
          onSaveSupabaseConfig={onSaveSupabaseConfig}
        />
      );
    }

    return <>{children}</>;
  }

  // Sin Supabase configurado (entorno local sin credenciales): ofrece configurar o modo local explícito.
  if (localBypass) {
    return <>{children}</>;
  }

  return (
    <AuthGatePage
      mode="unconfigured"
      lastError={cloud.lastError}
      configError={cloud.configError}
      onGoogleSignIn={cloud.signInWithGoogle}
      onEmailSignIn={cloud.signIn}
      onSignOut={cloud.signOut}
      onSaveSupabaseConfig={onSaveSupabaseConfig}
      onContinueLocal={handleContinueLocal}
    />
  );
}

export function AuthGate({ children }: { children: ReactNode }) {
  const cloud = useCloudSync();
  const { repos } = useDatabase();

  async function handleSaveSupabaseConfig(url: string, anonKey: string) {
    await repos.settings.update({
      supabaseUrl: url,
      supabaseAnonKey: anonKey,
    });
  }

  return (
    <AuthGateView
      cloud={cloud}
      onSaveSupabaseConfig={handleSaveSupabaseConfig}
    >
      {children}
    </AuthGateView>
  );
}
