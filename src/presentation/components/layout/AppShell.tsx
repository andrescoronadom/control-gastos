import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  BarChart3,
  ClipboardList,
  Home,
  Plus,
  ReceiptText,
  User,
} from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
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
  rightSlot?: ReactNode;
  children: ReactNode;
}

/**
 * Estructura de navegación persistente y sin callejones sin salida (IA v2):
 * - Móvil: Bottom Bar de 5 posiciones: Inicio | Movimientos | + Agregar | Pedidos | Tableros.
 * - Escritorio: Sidebar lateral izquierda con botón "+ Agregar" y los 5 destinos (incl. Perfil & Gestión).
 * - Subflujos: enlace visible "← Inicio" preservando filtros en URL.
 */
export function AppShell({
  title,
  subtitle,
  backTo,
  backLabel = 'Inicio',
  rightSlot,
  children,
}: AppShellProps) {
  const location = useLocation();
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
    <div className="min-h-dvh bg-[#F4F6FA] text-[#0F172A] flex flex-col md:flex-row">
      {/* Sidebar Desktop */}
      <aside
        aria-label="Navegación principal escritorio"
        className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200/90 bg-white px-4 py-6"
      >
        <div className="mb-6 px-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0E6F55]">
            Qué Gusto
          </p>
          <h1 className="text-lg font-bold text-[#0F172A]">
            Control de Gastos
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setAddSheetOpen(true)}
          className="mb-5 flex items-center justify-center gap-2 min-h-11 rounded-2xl bg-[#0E6F55] text-white text-sm font-semibold shadow-sm hover:bg-[#0B5A45] transition-executive cursor-pointer"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Agregar</span>
        </button>

        <nav className="flex flex-col gap-1.5" aria-label="Secciones">
          {SIDEBAR_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={`${item.to}${query}`}
                className={[
                  'flex items-center gap-3 rounded-2xl px-3 min-h-10 text-sm font-medium transition-executive',
                  active
                    ? 'bg-emerald-50 text-[#0E6F55] border border-emerald-200 font-semibold'
                    : 'text-[#475569] hover:text-[#0F172A] hover:bg-slate-100',
                ].join(' ')}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </aside>

      {/* Contenido Principal */}
      <div className="flex-1 md:pl-64 flex flex-col min-h-dvh">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-[#F4F6FA]/90 backdrop-blur px-4 py-3">
          <div className="mx-auto max-w-4xl flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {backTo ? (
                <Link
                  to={`${backTo}${query}`}
                  className="inline-flex items-center gap-1.5 min-h-11 md:min-h-9 px-3.5 rounded-full bg-white border border-slate-200 shadow-2xs text-sm font-medium text-[#0F172A] hover:bg-slate-50 shrink-0"
                >
                  <ArrowLeft
                    className="h-4 w-4 text-[#0E6F55]"
                    aria-hidden="true"
                  />
                  <span>{backLabel}</span>
                </Link>
              ) : null}
              <div className="min-w-0">
                <h2 className="text-base md:text-lg font-bold text-[#0F172A] truncate">
                  {title}
                </h2>
                {subtitle ? (
                  <p className="text-xs text-[#475569] truncate">{subtitle}</p>
                ) : null}
              </div>
            </div>
            {rightSlot ? <div className="shrink-0">{rightSlot}</div> : null}
          </div>
        </header>

        <main className="flex-1 mx-auto w-full max-w-4xl px-4 pt-4 pb-24 md:pb-8">
          {children}
        </main>
      </div>

      {/* Bottom Navigation Móvil (5 posiciones IA v2: Inicio | Movimientos | + Agregar | Pedidos | Tableros) */}
      <nav
        aria-label="Navegación principal móvil"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur shadow-[0_-4px_20px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-end">
          {/* 1. Inicio */}
          <MobileNavLink
            to={`/${query}`}
            label="Inicio"
            icon={Home}
            active={isActive('/')}
          />

          {/* 2. Movimientos */}
          <MobileNavLink
            to={`/movimientos${query}`}
            label="Movimientos"
            icon={ReceiptText}
            active={isActive('/movimientos')}
          />

          {/* 3. + Agregar (Botón Central Elevado) */}
          <button
            type="button"
            onClick={() => setAddSheetOpen(true)}
            aria-label="Agregar movimiento"
            aria-expanded={addSheetOpen}
            className="flex flex-col items-center justify-center gap-0.5 min-h-14 py-1.5 text-[11px] font-semibold text-[#0E6F55] cursor-pointer"
          >
            <span className="-mt-4 h-11 w-11 rounded-full bg-[#0E6F55] text-white flex items-center justify-center shadow-[0_6px_16px_rgba(14,111,85,0.35)] ring-4 ring-white transition-executive">
              <Plus className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="truncate max-w-full px-1">Agregar</span>
          </button>

          {/* 4. Pedidos */}
          <MobileNavLink
            to={`/pedidos${query}`}
            label="Pedidos"
            icon={ClipboardList}
            active={isActive('/pedidos')}
          />

          {/* 5. Tableros */}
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
        'flex flex-col items-center justify-center gap-1 min-h-14 py-1.5 text-[11px] font-medium transition-executive',
        active
          ? 'text-[#0E6F55] font-semibold'
          : 'text-[#64748B] hover:text-[#0F172A]',
      ].join(' ')}
    >
      <span
        className={[
          'rounded-full px-2.5 py-1 transition-executive',
          active ? 'bg-emerald-50' : '',
        ].join(' ')}
      >
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
      </span>
      <span className="truncate max-w-full px-1">{label}</span>
    </Link>
  );
}
