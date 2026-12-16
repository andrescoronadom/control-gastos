import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  BarChart3,
  ClipboardList,
  Home,
  LogOut,
  Plus,
  ReceiptText,
  User,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useCloudSync } from '../../../app/cloud-sync-context';
import {
  lockAppSession,
  readLocalBypass,
} from '../../../infrastructure/supabase/client';
import { useFilterStore } from '../../state/filter-store';
import { AddActionSheet } from '../navigation/AddActionSheet';

export interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
}

export const SIDEBAR_NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Inicio', icon: Home },
  { to: '/movimientos', label: 'Movimientos', icon: ReceiptText },
  { to: '/pedidos', label: 'Pedidos', icon: ClipboardList },
  { to: '/tableros', label: 'Tableros', icon: BarChart3 },
  { to: '/perfil', label: 'Perfil & Gestión', icon: User },
];

export interface AppShellProps {
  title: string;
  subtitle?: string;
  backTo?: string;
  backLabel?: string;
  headerVariant?: 'default' | 'carbon';
  headerLeftSlot?: ReactNode;
  rightSlot?: ReactNode;
  children: ReactNode;
}

/**
 * Estructura de navegación persistente v3 (Carbon & Lime Neo-Fintech):
 * - Móvil: Bottom Bar de 5 posiciones con indicador superior Carbon y FAB central Obsidian + Acid Lime.
 * - Escritorio: Sidebar limpia con CTA Acid Lime (+ Agregar) y destino activo Obsidian.
 */
export function AppShell({
  title,
  subtitle,
  backTo,
  backLabel = 'Inicio',
  headerVariant = 'default',
  headerLeftSlot,
  rightSlot,
  children,
}: AppShellProps) {
  const location = useLocation();
  const cloud = useCloudSync();
  const { syncFromSearchParams, buildQueryString } = useFilterStore();
  const [addSheetOpen, setAddSheetOpen] = useState(false);

  useEffect(() => {
    if (location.search) {
      syncFromSearchParams(location.search);
    }
  }, [location.search, syncFromSearchParams]);

  const query = buildQueryString();
  const isActive = (path: string) => {
    if (path === '/') {
      return location.pathname === '/';
    }
    if (path === '/perfil') {
      return (
        location.pathname.startsWith('/perfil') ||
        location.pathname.startsWith('/gestion')
      );
    }
    return location.pathname.startsWith(path);
  };

  return (
    <div className="min-h-dvh bg-[#F7F8FA] text-[#111315] flex flex-col md:flex-row">
      {/* Sidebar Desktop */}
      <aside
        aria-label="Navegación principal escritorio"
        className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-[#E6E8EC] bg-white px-4 py-6"
      >
        <div className="mb-6 px-2 flex items-center gap-2.5">
          <span className="h-9 w-9 rounded-2xl bg-[#141517] text-[#C4F82A] flex items-center justify-center font-display font-extrabold text-sm shrink-0">
            CF
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#868C98]">
              Personal &amp; Negocio
            </p>
            <h1 className="text-base font-display font-bold text-[#111315] truncate">
              Control de Finanzas
            </h1>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setAddSheetOpen(true)}
          className="mb-5 flex items-center justify-center gap-2 min-h-11 rounded-full bg-[#C4F82A] text-[#111315] text-on-lime text-sm font-semibold shadow-[0_2px_10px_rgba(196,248,42,0.3)] hover:bg-[#B5EA1E] transition-executive cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Agregar</span>
        </button>

        <nav className="flex flex-col gap-1.5 flex-1" aria-label="Secciones">
          {SIDEBAR_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={`${item.to}${query}`}
                className={[
                  'flex items-center gap-3 rounded-2xl px-3.5 min-h-10 text-sm font-medium transition-executive',
                  active
                    ? 'bg-[#141517] text-white font-semibold shadow-xs'
                    : 'text-[#525866] hover:text-[#111315] hover:bg-[#F4F5F7]',
                ].join(' ')}
              >
                <Icon
                  className={[
                    'h-4 w-4 shrink-0',
                    active ? 'text-[#C4F82A]' : '',
                  ].join(' ')}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {cloud.user || readLocalBypass() ? (
          <div className="pt-4 mt-4 border-t border-[#E6E8EC] space-y-2">
            <p className="px-2 text-[11px] font-medium text-[#868C98] truncate">
              {cloud.user ? cloud.user.email : 'Modo local activo'}
            </p>
            <button
              type="button"
              onClick={() =>
                void (cloud.user
                  ? cloud.signOut()
                  : Promise.resolve(lockAppSession()))
              }
              className="w-full flex items-center gap-2.5 rounded-2xl px-3.5 min-h-10 text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] transition-executive cursor-pointer"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        ) : null}
      </aside>

      {/* Contenido Principal */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-dvh">
        {headerVariant === 'carbon' ? (
          <>
            <header className="bg-[#141517] text-white px-4 pt-3.5 pb-8">
              <div className="mx-auto max-w-4xl space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {headerLeftSlot}
                  </div>
                  {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-display font-bold text-white truncate">
                    {title}
                  </h2>
                  {subtitle ? (
                    <p className="text-xs text-[#9BA1AE] truncate mt-0.5">
                      {subtitle}
                    </p>
                  ) : null}
                </div>
              </div>
            </header>

            <main className="flex-1 -mt-4 rounded-t-[28px] md:rounded-t-[32px] bg-[#F4F5F7]">
              <div className="mx-auto w-full max-w-4xl px-4 pt-5 pb-24 md:pb-8">
                {children}
              </div>
            </main>
          </>
        ) : (
          <>
            <header className="sticky top-0 z-20 border-b border-[#E6E8EC]/70 bg-[#F7F8FA]/90 backdrop-blur-md px-4 py-3">
              <div className="mx-auto max-w-4xl flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {backTo ? (
                    <Link
                      to={`${backTo}${query}`}
                      className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full bg-white border border-[#E6E8EC] shadow-2xs text-sm font-semibold text-[#111315] hover:bg-[#F4F5F7] transition-executive shrink-0"
                    >
                      <ArrowLeft
                        className="h-4 w-4 text-[#111315]"
                        aria-hidden="true"
                      />
                      <span>{backLabel}</span>
                    </Link>
                  ) : null}
                  <div className="min-w-0">
                    <h2 className="text-base md:text-lg font-display font-bold text-[#111315] truncate">
                      {title}
                    </h2>
                    {subtitle ? (
                      <p className="text-xs text-[#525866] truncate">{subtitle}</p>
                    ) : null}
                  </div>
                </div>
                {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
              </div>
            </header>

            <main className="flex-1 mx-auto w-full max-w-4xl px-4 pt-4 pb-24 md:pb-8">
              {children}
            </main>
          </>
        )}
      </div>

      {/* Bottom Navigation Móvil (5 posiciones: Inicio | Movimientos | + Agregar | Pedidos | Tableros) */}
      <nav
        aria-label="Navegación principal móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[#E6E8EC] bg-white/95 backdrop-blur-md shadow-[0_-4px_20px_rgba(17,19,21,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-end">
          <MobileNavLink
            to={`/${query}`}
            label="Inicio"
            icon={Home}
            active={isActive('/')}
          />

          <MobileNavLink
            to={`/movimientos${query}`}
            label="Movimientos"
            icon={ReceiptText}
            active={isActive('/movimientos')}
          />

          {/* Botón Central Elevado Carbon Obsidian + Acid Lime */}
          <button
            type="button"
            onClick={() => setAddSheetOpen(true)}
            aria-label="Agregar movimiento"
            aria-expanded={addSheetOpen}
            className="flex flex-col items-center justify-center gap-0.5 min-h-14 py-1.5 text-[11px] font-semibold text-[#111315] cursor-pointer"
          >
            <span className="-mt-5 h-12 w-12 rounded-full bg-[#141517] text-[#C4F82A] flex items-center justify-center shadow-[0_8px_20px_rgba(17,19,21,0.28)] ring-4 ring-white transition-executive">
              <Plus className="h-5 w-5 stroke-[2.5]" aria-hidden="true" />
            </span>
            <span className="truncate max-w-full px-1">Agregar</span>
          </button>

          <MobileNavLink
            to={`/pedidos${query}`}
            label="Pedidos"
            icon={ClipboardList}
            active={isActive('/pedidos')}
          />

          <MobileNavLink
            to={`/tableros${query}`}
            label="Tableros"
            icon={BarChart3}
            active={isActive('/tableros')}
          />
        </div>
      </nav>

      <AddActionSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        queryString={query}
      />
    </div>
  );
}

function MobileNavLink({
  to,
  label,
  icon: Icon,
  active,
}: {
  to: string;
  label: string;
  icon: typeof Home;
  active: boolean;
}) {
  return (
    <Link
      to={to}
      aria-current={active ? 'page' : undefined}
      className={[
        'relative flex flex-col items-center justify-center gap-1 min-h-14 py-1.5 text-[11px] transition-executive',
        active
          ? 'text-[#111315] font-semibold'
          : 'text-[#868C98] font-medium hover:text-[#111315]',
      ].join(' ')}
    >
      {active ? (
        <span
          className="absolute top-0 h-0.5 w-6 rounded-full bg-[#141517]"
          aria-hidden="true"
        />
      ) : null}
      <span
        className={[
          'rounded-full px-2.5 py-0.5 transition-executive',
          active ? 'bg-[#C4F82A] text-[#111315] text-on-lime' : '',
        ].join(' ')}
      >
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      </span>
      <span className="truncate max-w-full px-1">{label}</span>
    </Link>
  );
}
