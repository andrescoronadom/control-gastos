import type { User } from '@supabase/supabase-js';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  formatSupabaseAuthError,
  getSupabaseClient,
  isEmailAllowed,
  lockAppSession,
  parseAllowedEmails,
  resolveSupabaseConfig,
  type SupabaseConfigSource,
} from '../infrastructure/supabase/client';
import { backfillOrderPaymentIncomes } from '../infrastructure/persistence/order-payment-income-backfill';
import {
  pushDirtyEntities,
  runCloudSync,
  SupabaseSyncTransport,
  type CloudSyncResult,
} from '../infrastructure/supabase/cloud-sync-engine';
import type { SyncEntityType } from '../infrastructure/persistence/dexie-db';
import { useSettings } from '../presentation/hooks/useSettings';
import { useDatabase } from './database-context';

export type CloudSyncStatus =
  | 'idle'
  | 'syncing'
  | 'synced'
  | 'error'
  | 'offline';

export interface CloudSyncContextValue {
  isConfigured: boolean;
  configSource: SupabaseConfigSource;
  configError: string | null;
  authLoading: boolean;
  allowedEmails: ReadonlyArray<string>;
  isAuthorized: boolean;
  user: User | null;
  status: CloudSyncStatus;
  lastSyncedAt?: string;
  lastError: string | null;
  lastResult: CloudSyncResult | null;
  signInWithGoogle: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<CloudSyncResult | null>;
}

const DEFAULT_CONTEXT: CloudSyncContextValue = {
  isConfigured: false,
  configSource: 'none',
  configError: null,
  authLoading: false,
  allowedEmails: [],
  isAuthorized: false,
  user: null,
  status: 'idle',
  lastSyncedAt: undefined,
  lastError: null,
  lastResult: null,
  async signInWithGoogle() {
    throw new Error('Sincronización en la nube no configurada.');
  },
  async signIn() {
    throw new Error('Sincronización en la nube no configurada.');
  },
  async signUp() {
    throw new Error('Sincronización en la nube no configurada.');
  },
  async signOut() {},
  async syncNow() {
    return null;
  },
};

const CloudSyncContext = createContext<CloudSyncContextValue>(DEFAULT_CONTEXT);

export function useCloudSync(): CloudSyncContextValue {
  return useContext(CloudSyncContext);
}

const DEBOUNCE_MS = 2500;
const VISIBILITY_MIN_GAP_MS = 15_000;

export function CloudSyncProvider({ children }: { children: ReactNode }) {
  const { db } = useDatabase();
  const { settings } = useSettings();

  const resolution = useMemo(
    () =>
      resolveSupabaseConfig({
        supabaseUrl: settings.supabaseUrl,
        supabaseAnonKey: settings.supabaseAnonKey,
      }),
    [settings.supabaseUrl, settings.supabaseAnonKey],
  );

  const resolvedConfig = resolution.config;
  const configError = resolution.configError;

  const client = useMemo(
    () =>
      resolvedConfig
        ? getSupabaseClient(resolvedConfig.url, resolvedConfig.anonKey)
        : null,
    [resolvedConfig],
  );

  const [user, setUser] = useState<User | null>(null);
  const [sessionLoadedClient, setSessionLoadedClient] = useState<
    ReturnType<typeof getSupabaseClient>
  >(null);
  const [status, setStatus] = useState<CloudSyncStatus>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle',
  );
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<CloudSyncResult | null>(null);

  const syncingRef = useRef(false);
  const isApplyingRemoteRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const dirtyKeysRef = useRef<Set<string>>(new Set());
  const lastAttemptMsRef = useRef(0);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const searchParams = new URLSearchParams(window.location.search);
    const hashRaw = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const hashParams = new URLSearchParams(hashRaw);
    const oauthErr =
      searchParams.get('error_description') ??
      hashParams.get('error_description');
    if (oauthErr) {
      setLastError(formatSupabaseAuthError(oauthErr));
    }
  }, []);

  useEffect(() => {
    if (!client) {
      setUser(null);
      setSessionLoadedClient(null);
      return;
    }

    let mounted = true;
    void client.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        setUser(data.session?.user ?? null);
        setSessionLoadedClient(client);
      })
      .catch(() => {
        if (!mounted) return;
        setUser(null);
        setSessionLoadedClient(client);
      });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setSessionLoadedClient(client);
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [client]);

  const allowedEmails = useMemo(() => parseAllowedEmails(), []);
  const isAuthorized = Boolean(user) && isEmailAllowed(user?.email, allowedEmails);
  const authLoading = Boolean(client) && sessionLoadedClient !== client;

  const syncNow = useCallback(async (): Promise<CloudSyncResult | null> => {
    if (!client || !user || !isAuthorized) {
      return null;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return null;
    }
    if (syncingRef.current) {
      return null;
    }

    syncingRef.current = true;
    lastAttemptMsRef.current = Date.now();
    setStatus('syncing');
    setLastError(null);

    try {
      const transport = new SupabaseSyncTransport(client);
      const result = await runCloudSync({
        db,
        userId: user.id,
        transport,
        onApplyingRemote: (active) => {
          isApplyingRemoteRef.current = active;
        },
      });
      if (result.pulled > 0) {
        await backfillOrderPaymentIncomes(db);
      }
      setLastResult(result);
      setStatus('synced');
      return result;
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Error al sincronizar con Supabase.';
      setLastError(msg);
      setStatus('error');
      return null;
    } finally {
      syncingRef.current = false;
    }
  }, [client, user, isAuthorized, db]);

  const flushDirtyNow = useCallback(async (): Promise<CloudSyncResult | null> => {
    if (!client || !user || !isAuthorized) {
      return null;
    }
    if (dirtyKeysRef.current.size === 0) {
      return null;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setStatus('offline');
      return null;
    }
    if (syncingRef.current) {
      return null;
    }

    const keys = Array.from(dirtyKeysRef.current);
    dirtyKeysRef.current.clear();

    syncingRef.current = true;
    lastAttemptMsRef.current = Date.now();
    setStatus('syncing');
    setLastError(null);

    try {
      const transport = new SupabaseSyncTransport(client);
      const result = await pushDirtyEntities({
        db,
        userId: user.id,
        transport,
        keys,
      });
      setLastResult(result);
      setStatus('synced');
      return result;
    } catch (error) {
      for (const k of keys) dirtyKeysRef.current.add(k);
      const msg =
        error instanceof Error
          ? error.message
          : 'Error al sincronizar con Supabase.';
      setLastError(msg);
      setStatus('error');
      return null;
    } finally {
      syncingRef.current = false;
    }
  }, [client, user, isAuthorized, db]);

  // Sincronización automática al iniciar sesión / cargar sesión guardada
  useEffect(() => {
    if (client && user && isAuthorized) {
      void syncNow();
    }
  }, [client, user, isAuthorized, syncNow]);

  // Reconexión automática y re-sync al volver a enfocar la pestaña/app
  useEffect(() => {
    if (!client || !user || !isAuthorized) return;

    const handleOnline = () => {
      void syncNow();
    };
    const handleOffline = () => {
      setStatus('offline');
    };
    const handleVisibility = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastAttemptMsRef.current > VISIBILITY_MIN_GAP_MS
      ) {
        void syncNow();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [client, user, isAuthorized, syncNow]);

  // Escucha mutaciones locales en IndexedDB para subir solo los registros modificados (O(1))
  useEffect(() => {
    if (!client || !user || !isAuthorized) return;

    const scheduleDirtyPush = (entityType: SyncEntityType, primKey: unknown) => {
      if (isApplyingRemoteRef.current) return;
      if (typeof primKey === 'string' && primKey) {
        dirtyKeysRef.current.add(`${entityType}:${primKey}`);
      }
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void flushDirtyNow();
      }, DEBOUNCE_MS);
    };

    const syncedTableDefs: Array<{
      entityType: SyncEntityType;
      table: (typeof db)[keyof typeof db];
    }> = [
      { entityType: 'group', table: db.groups },
      { entityType: 'category', table: db.categories },
      { entityType: 'expense', table: db.expenses },
      { entityType: 'income', table: db.incomes },
      { entityType: 'income_pocket', table: db.incomePockets },
      { entityType: 'savings_goal', table: db.savingsGoals },
      { entityType: 'payment_account', table: db.paymentAccounts },
      { entityType: 'order', table: db.orders },
      { entityType: 'order_payment', table: db.orderPayments },
      { entityType: 'budget', table: db.budgets },
      { entityType: 'recurring_template', table: db.recurringTemplates },
      { entityType: 'receipt_meta', table: db.receipts },
    ];

    const subscriptions = syncedTableDefs.map(({ entityType, table }) => {
      const t = table as typeof db.expenses;
      const onCreating = (primKey: string, obj: { id?: string }) => {
        scheduleDirtyPush(entityType, primKey ?? obj?.id);
      };
      const onUpdating = (_mods: object, primKey: string) => {
        scheduleDirtyPush(entityType, primKey);
      };
      const onDeleting = (primKey: string) => {
        scheduleDirtyPush(entityType, primKey);
      };
      t.hook('creating', onCreating);
      t.hook('updating', onUpdating);
      t.hook('deleting', onDeleting);
      return { t, onCreating, onUpdating, onDeleting };
    });

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      for (const { t, onCreating, onUpdating, onDeleting } of subscriptions) {
        t.hook('creating').unsubscribe(onCreating);
        t.hook('updating').unsubscribe(onUpdating);
        t.hook('deleting').unsubscribe(onDeleting);
      }
    };
  }, [client, user, isAuthorized, db, flushDirtyNow]);

  const signInWithGoogle = useCallback(async () => {
    if (!client) {
      throw new Error('Configura primero la URL y Key de Supabase.');
    }
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/` : undefined;
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      throw new Error(formatSupabaseAuthError(error.message));
    }
  }, [client]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!client) {
        throw new Error('Configura primero la URL y Key de Supabase.');
      }
      const { error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) {
        throw new Error(formatSupabaseAuthError(error.message));
      }
    },
    [client],
  );

  const signUp = useCallback(
    async (email: string, password: string) => {
      if (!client) {
        throw new Error('Configura primero la URL y Key de Supabase.');
      }
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
      });
      if (error) {
        throw new Error(formatSupabaseAuthError(error.message));
      }
      return {
        needsEmailConfirmation: Boolean(data.user && !data.session),
      };
    },
    [client],
  );

  const signOut = useCallback(async () => {
    try {
      if (client) {
        await client.auth.signOut();
      }
    } finally {
      setUser(null);
      setStatus('idle');
      setLastError(null);
      lockAppSession();
    }
  }, [client]);

  const value = useMemo<CloudSyncContextValue>(
    () => ({
      isConfigured: Boolean(resolvedConfig && client),
      configSource: resolvedConfig?.source ?? 'none',
      configError,
      authLoading,
      allowedEmails,
      isAuthorized,
      user,
      status,
      lastSyncedAt: lastResult?.syncedAt ?? settings.lastCloudSyncAt,
      lastError,
      lastResult,
      signInWithGoogle,
      signIn,
      signUp,
      signOut,
      syncNow,
    }),
    [
      resolvedConfig,
      client,
      configError,
      authLoading,
      allowedEmails,
      isAuthorized,
      user,
      status,
      lastResult,
      settings.lastCloudSyncAt,
      lastError,
      signInWithGoogle,
      signIn,
      signUp,
      signOut,
      syncNow,
    ],
  );

  return (
    <CloudSyncContext.Provider value={value}>
      {children}
    </CloudSyncContext.Provider>
  );
}
