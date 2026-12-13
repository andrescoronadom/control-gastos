import { useMemo } from 'react';
import { BarChart3, Camera, ClipboardPlus, PenLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  amountForGroup,
  filterExpensesByGroup,
  summarizeByGroupKind,
} from '../../domain/services/expense-summary';
import { formatMoney } from '../../domain/services/money';
import { resolvePeriodRange } from '../../domain/services/period';
import { ExpenseRow } from '../components/expenses/ExpenseRow';
import { AppShell } from '../components/layout/AppShell';
import { Card, HeroCard } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useCategories } from '../hooks/useCategories';
import { useExpensesInRange, useRecentExpenses } from '../hooks/useExpenses';
import { useGroups } from '../hooks/useGroups';
import { useSettings } from '../hooks/useSettings';
import { useFilterStore } from '../state/filter-store';

export function HomePage() {
  const { groupId, setGroupId, buildQueryString } = useFilterStore();
  const { settings } = useSettings();
  const { allGroups, activeGroups } = useGroups();
  const { allCategories } = useCategories();

  const monthRange = useMemo(() => resolvePeriodRange('month'), []);
  const { expenses: monthExpenses } = useExpensesInRange(
    monthRange.start,
    monthRange.end,
  );
  const { expenses: recentExpenses } = useRecentExpenses(5);

  const groupsById = useMemo(
    () => new Map(allGroups.map((g) => [g.id, g])),
    [allGroups],
  );
  const categoriesById = useMemo(
    () => new Map(allCategories.map((c) => [c.id, c])),
    [allCategories],
  );

  const filteredMonth = useMemo(
    () => filterExpensesByGroup(monthExpenses, groupId),
    [monthExpenses, groupId],
  );

  const heroTotalMinor = useMemo(
    () =>
      filteredMonth.reduce(
        (sum, exp) => sum + amountForGroup(exp, groupId),
        0,
      ),
    [filteredMonth, groupId],
  );

  const kindSummary = useMemo(
    () => summarizeByGroupKind(monthExpenses, groupsById),
    [monthExpenses, groupsById],
  );

  const query = buildQueryString();

  const quickGroups = [
    { id: 'all', label: 'Todos' },
    ...activeGroups.map((g) => ({ id: g.id, label: g.name })),
  ];

  return (
    <AppShell
      title="Inicio"
      subtitle="Operación diaria · Personal & Emprendimiento"
      rightSlot={<StatusBadge tone="success" label="Local-First" />}
    >
      <div className="space-y-4">
        {/* Selector rápido de grupo (Patrón en Z arriba izquierda) */}
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          role="group"
          aria-label="Filtrar grupo activo"
        >
          {quickGroups.map((group) => {
            const selected = groupId === group.id;
            return (
              <button
                key={group.id}
                type="button"
                onClick={() => setGroupId(group.id)}
                className={[
                  'min-h-11 md:min-h-9 px-4 rounded-full text-sm font-medium shrink-0 transition-executive cursor-pointer',
                  selected
                    ? 'bg-[#0E6F55] text-white font-semibold shadow-xs'
                    : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                ].join(' ')}
              >
                {group.label}
              </button>
            );
          })}
        </div>

        {/* Hero Card estilo Finora en Esmeralda Ejecutivo */}
        <HeroCard className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-emerald-100/80">
                Gasto del mes actual ({settings.baseCurrency})
              </p>
              <p className="mt-1 text-3xl font-bold font-mono-tabular text-white">
                {formatMoney(heroTotalMinor, settings.baseCurrency)}
              </p>
            </div>
            <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
              {filteredMonth.length}{' '}
              {filteredMonth.length === 1 ? 'movimiento' : 'movimientos'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/15">
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
              <p className="text-xs text-emerald-100/80">Personal</p>
              <p className="mt-1 text-base font-semibold font-mono-tabular text-white">
                {formatMoney(kindSummary.personalMinor, settings.baseCurrency)}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-xs">
              <p className="text-xs text-emerald-100/80">Emprendimiento</p>
              <p className="mt-1 text-base font-semibold font-mono-tabular text-emerald-200">
                {formatMoney(kindSummary.businessMinor, settings.baseCurrency)}
              </p>
            </div>
          </div>

          {kindSummary.eventMinor > 0 ? (
            <div className="rounded-2xl bg-white/10 px-3 py-2 flex items-center justify-between text-xs">
              <span className="text-emerald-100/90">Eventos / campañas</span>
              <span className="font-semibold font-mono-tabular text-amber-200">
                {formatMoney(kindSummary.eventMinor, settings.baseCurrency)}
              </span>
            </div>
          ) : null}
        </HeroCard>

        {/* Acciones rápidas en Zona del Pulgar (Ley de Fitts >= 48px) */}
        <section
          aria-label="Acciones rápidas"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
        >
          <Link
            to={`/escanear${query}`}
            className="flex flex-col items-center justify-center gap-1.5 min-h-14 rounded-2xl bg-[#0E6F55] text-white p-3 shadow-sm hover:bg-[#0B5A45] transition-executive"
          >
            <Camera className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold text-center">
              Escanear Factura
            </span>
          </Link>

          <Link
            to={`/gastos/nuevo${query}`}
            className="flex flex-col items-center justify-center gap-1.5 min-h-14 rounded-2xl bg-white border border-slate-200 text-[#0F172A] p-3 shadow-2xs hover:bg-slate-50 transition-executive"
          >
            <PenLine className="h-5 w-5 text-[#0E6F55]" aria-hidden="true" />
            <span className="text-xs font-semibold text-center">
              Registro Manual
            </span>
          </Link>

          <Link
            to={`/pedidos${query}`}
            className="flex flex-col items-center justify-center gap-1.5 min-h-14 rounded-2xl bg-white border border-slate-200 text-[#0F172A] p-3 shadow-2xs hover:bg-slate-50 transition-executive"
          >
            <ClipboardPlus className="h-5 w-5 text-[#0284C7]" aria-hidden="true" />
            <span className="text-xs font-semibold text-center">
              Pedidos / Abonos
            </span>
          </Link>

          <Link
            to={`/tableros${query}`}
            className="flex flex-col items-center justify-center gap-1.5 min-h-14 rounded-2xl bg-white border border-slate-200 text-[#0F172A] p-3 shadow-2xs hover:bg-slate-50 transition-executive"
          >
            <BarChart3 className="h-5 w-5 text-[#D97706]" aria-hidden="true" />
            <span className="text-xs font-semibold text-center">Tableros</span>
          </Link>
        </section>

        {/* Últimos movimientos o estado vacío */}
        {recentExpenses.length === 0 ? (
          <Card className="text-center py-8 space-y-2">
            <p className="text-sm font-semibold text-[#0F172A]">
              Aún no hay movimientos registrados este mes
            </p>
            <p className="text-xs text-[#64748B] max-w-sm mx-auto">
              Toma una foto a tu primera factura o registra un gasto manual para
              ver el pulso de tus finanzas en tiempo real.
            </p>
          </Card>
        ) : (
          <section aria-label="Últimos movimientos" className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                Últimos movimientos
              </h3>
              <Link
                to={`/movimientos${query}`}
                className="text-xs font-semibold text-[#0E6F55] hover:underline"
              >
                Ver todos →
              </Link>
            </div>
            <div className="space-y-2">
              {recentExpenses.map((expense) => (
                <ExpenseRow
                  key={expense.id}
                  expense={expense}
                  groupsById={groupsById}
                  categoriesById={categoriesById}
                  activeGroupId={groupId}
                  queryString={query}
                  showDate
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
