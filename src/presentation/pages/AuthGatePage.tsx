import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { validateSupabaseCredentials } from '../../infrastructure/supabase/client';
import { HeroCard } from '../components/ui/Card';

export type AuthGateMode = 'loading' | 'login' | 'unauthorized' | 'unconfigured';

export interface AuthGatePageProps {
  mode: AuthGateMode;
  userEmail?: string | null;
  lastError?: string | null;
  configError?: string | null;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onSaveSupabaseConfig: (url: string, anonKey: string) => Promise<void>;
  onContinueLocal?: () => void;
}

function GoogleMark() {
  return (
    <span className="h-6 w-6 rounded-full bg-white flex items-center justify-center shrink-0 shadow-2xs">
      <svg
        className="h-4 w-4"
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3.01h3.88c2.27-2.09 3.54-5.17 3.54-8.88Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.07 7.94-2.85l-3.88-3.01c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.34a7.2 7.2 0 0 1 0-4.68v-3.1H1.28a12 12 0 0 0 0 10.88l4-3.1Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.56l4 3.1C6.23 6.86 8.88 4.75 12 4.75Z"
        />
      </svg>
    </span>
  );
}

export function AuthGatePage({
  mode,
  userEmail,
  lastError,
  configError,
  onGoogleSignIn,
  onEmailSignIn,
  onSignOut,
  onSaveSupabaseConfig,
  onContinueLocal,
}: AuthGatePageProps) {
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseKey, setSupabaseKey] = useState('');
  const [showKey, setShowKey] = useState(false);

  const visibleError = localError ?? lastError ?? configError ?? null;

  async function handleGoogleClick() {
    setBusy(true);
    setLocalError(null);
    try {
      await onGoogleSignIn();
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'No pudimos conectar con Google.',
      );
      setBusy(false);
    }
  }

  async function handleEmailSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      setLocalError(
        'Ingresa tu correo y una contraseña de al menos 6 caracteres.',
      );
      return;
    }
    setBusy(true);
    setLocalError(null);
    try {
      await onEmailSignIn(email.trim(), password);
      setPassword('');
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'No pudimos iniciar sesión.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOutClick() {
    setBusy(true);
    setLocalError(null);
    try {
      await onSignOut();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveConfig(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);
    const err = validateSupabaseCredentials(supabaseUrl, supabaseKey);
    if (err) {
      setLocalError(err);
      return;
    }
    setBusy(true);
    try {
      await onSaveSupabaseConfig(supabaseUrl.trim(), supabaseKey.trim());
    } catch (saveErr) {
      setLocalError(
        saveErr instanceof Error
          ? saveErr.message
          : 'No se pudieron guardar las credenciales.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-[#F7F8FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <HeroCard variant="carbon" className="p-6 sm:p-8 space-y-6">
          {/* Identidad v3 */}
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="h-11 w-11 rounded-2xl bg-[#C4F82A] text-[#111315] text-on-lime font-display font-extrabold text-base flex items-center justify-center shrink-0">
                  CF
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9BA1AE]">
                    Personal &amp; Negocio
                  </p>
                  <h1 className="text-xl font-display font-bold text-white leading-tight">
                    Control de Finanzas
                  </h1>
                </div>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/10 px-3 py-1 text-xs font-medium text-[#E6E8EC]">
              <ShieldCheck
                className="h-3.5 w-3.5 text-[#C4F82A] shrink-0"
                aria-hidden="true"
              />
              <span>Acceso protegido con cuenta de Google</span>
            </div>

            <p className="text-xs sm:text-sm text-[#9BA1AE] leading-relaxed">
              Inicia sesión para consultar tu administración, ingresos, bolsas,
              gastos, pedidos y tableros privados.
            </p>
          </div>

          {visibleError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-2xl border border-red-400/35 bg-red-500/15 p-3 text-xs text-red-100"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 mt-0.5 text-red-300"
                aria-hidden="true"
              />
              <span>{visibleError}</span>
            </div>
          ) : null}

          {/* Modo Loading */}
          {mode === 'loading' ? (
            <div
              role="status"
              className="flex items-center justify-center gap-3 rounded-2xl bg-[#222428] border border-white/10 py-6 text-sm font-medium text-white"
            >
              <Loader2
                className="h-5 w-5 animate-spin text-[#C4F82A]"
                aria-hidden="true"
              />
              <span>Verificando tu sesión…</span>
            </div>
          ) : null}

          {/* Modo No autorizado (lista blanca de correos) */}
          {mode === 'unauthorized' ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="rounded-2xl border border-amber-300/35 bg-amber-500/15 p-4 space-y-2"
              >
                <div className="flex items-center gap-2 text-amber-200 font-semibold text-sm">
                  <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Acceso restringido</span>
                </div>
                <p className="text-xs text-[#E6E8EC] leading-relaxed">
                  La cuenta{' '}
                  <strong className="text-white">
                    {userEmail || 'actual'}
                  </strong>{' '}
                  no está autorizada para acceder a esta aplicación.
                </p>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSignOutClick()}
                className="w-full min-h-12 rounded-full bg-[#C4F82A] text-[#111315] text-on-lime hover:bg-[#B5EA1E] font-semibold text-sm flex items-center justify-center gap-2 transition-executive cursor-pointer disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>
                  {busy
                    ? 'Cerrando sesión…'
                    : 'Cerrar sesión y cambiar cuenta'}
                </span>
              </button>
            </div>
          ) : null}

          {/* Modo Login Obligatorio */}
          {mode === 'login' ? (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleGoogleClick()}
                className="w-full min-h-12 rounded-full bg-[#C4F82A] text-[#111315] text-on-lime hover:bg-[#B5EA1E] active:bg-[#A6DA15] font-semibold text-sm flex items-center justify-center gap-3 shadow-[0_6px_20px_rgba(196,248,42,0.28)] transition-executive cursor-pointer disabled:opacity-50"
              >
                <GoogleMark />
                <span>
                  {busy ? 'Conectando con Google…' : 'Continuar con Google'}
                </span>
              </button>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowEmailLogin((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9BA1AE] hover:text-white transition-executive cursor-pointer"
                >
                  {showEmailLogin ? (
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Acceder con correo y contraseña</span>
                </button>

                {showEmailLogin ? (
                  <form
                    onSubmit={(e) => void handleEmailSubmit(e)}
                    className="mt-3 space-y-2.5 rounded-2xl bg-[#222428] border border-white/10 p-3.5"
                  >
                    <input
                      type="email"
                      aria-label="Correo electrónico"
                      placeholder="tu@correo.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full min-h-10 rounded-xl bg-[#141517] border border-white/15 px-3 text-sm text-white placeholder:text-[#868C98] focus:outline-2 focus:outline-[#C4F82A]"
                    />
                    <input
                      type="password"
                      aria-label="Contraseña"
                      placeholder="Contraseña"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full min-h-10 rounded-xl bg-[#141517] border border-white/15 px-3 text-sm text-white placeholder:text-[#868C98] focus:outline-2 focus:outline-[#C4F82A]"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-10 rounded-full bg-white text-[#111315] hover:bg-[#E6E8EC] font-semibold text-xs transition-executive cursor-pointer disabled:opacity-50"
                    >
                      Iniciar sesión
                    </button>
                  </form>
                ) : null}
              </div>

              <p className="text-[11px] text-[#9BA1AE] text-center pt-1">
                Tus datos se sincronizan de forma privada con tu cuenta de Google en Supabase.
              </p>
            </div>
          ) : null}

          {/* Modo Entorno sin Supabase configurado */}
          {mode === 'unconfigured' ? (
            <div className="space-y-4">
              <form
                onSubmit={(e) => void handleSaveConfig(e)}
                className="space-y-2.5 rounded-2xl bg-[#222428] border border-white/10 p-3.5"
              >
                <p className="text-xs font-semibold text-white">
                  Conecta Supabase para habilitar el acceso con Google
                </p>
                <input
                  type="url"
                  aria-label="Supabase Project URL"
                  placeholder="https://xxxx.supabase.co"
                  value={supabaseUrl}
                  onChange={(e) => setSupabaseUrl(e.target.value)}
                  className="w-full min-h-10 rounded-xl bg-[#141517] border border-white/15 px-3 text-xs text-white placeholder:text-[#868C98] focus:outline-2 focus:outline-[#C4F82A]"
                />
                <div className="flex items-center gap-2">
                  <input
                    type={showKey ? 'text' : 'password'}
                    aria-label="Supabase Anon / Publishable Key"
                    placeholder="Supabase Anon / Publishable Key"
                    value={supabaseKey}
                    onChange={(e) => setSupabaseKey(e.target.value)}
                    className="flex-1 min-h-10 rounded-xl bg-[#141517] border border-white/15 px-3 text-xs text-white placeholder:text-[#868C98] focus:outline-2 focus:outline-[#C4F82A]"
                  />
                  <button
                    type="button"
                    aria-label={showKey ? 'Ocultar Key' : 'Mostrar Key'}
                    onClick={() => setShowKey((v) => !v)}
                    className="h-10 w-10 rounded-xl bg-[#141517] border border-white/15 text-[#9BA1AE] hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {showKey ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-10 rounded-full bg-[#C4F82A] text-[#111315] text-on-lime hover:bg-[#B5EA1E] font-semibold text-xs transition-executive cursor-pointer disabled:opacity-50"
                >
                  {busy ? 'Guardando…' : 'Guardar y activar acceso Google'}
                </button>
              </form>

              {onContinueLocal ? (
                <button
                  type="button"
                  onClick={onContinueLocal}
                  className="w-full min-h-10 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-medium text-[#E6E8EC] transition-executive cursor-pointer"
                >
                  Continuar en modo local (sin nube)
                </button>
              ) : null}
            </div>
          ) : null}
        </HeroCard>
      </div>
    </div>
  );
}
