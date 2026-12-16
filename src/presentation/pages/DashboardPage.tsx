import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Briefcase,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { OrderStatus, PeriodPreset } from '../../domain/models/common';
import {
  formatMoney,
  formatSignedMoney,
} from '../../domain/services/money';
import { PERIOD_LABELS, resolvePeriodRange, todayYmd } from '../../domain/services/period';
import { CategoryBreakdownChart } from '../components/charts/CategoryBreakdownChart';
import { GroupBudgetBars } from '../components/charts/GroupBudgetBars';
import { PnlComparisonChart } from '../components/charts/PnlComparisonChart';
import { PocketComparisonChart } from '../components/charts/PocketComparisonChart';
import { PocketFlowTrendChart } from '../components/charts/PocketFlowTrendChart';
import { TrendChart } from '../components/charts/TrendChart';
import { AppShell } from '../components/layout/AppShell';
import { Card, HeroCard } from '../components/ui/Card';
import { StatusBadge, type BadgeTone } from '../components/ui/StatusBadge';
import { TextField } from '../components/ui/TextField';
import { getIcon } from '../components/ui/icon-registry';
import { useDashboardData } from '../hooks/useDashboardData';
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '../labels';
import { useFilterStore } from '../state/filter-store';

type DashboardTab = 'expenses' | 'pockets' | 'pnl';

const ORDER_STATUS_TONES: Record<OrderStatus, BadgeTone> = {
  pending: 'warning',
  in_progress: 'info',
  delivered: 'success',
  cancelled: 'neutral',
};

const PRESET_ORDER: PeriodPreset[] = [
  '7d',
  'month',
  'prev_month',
  'year',
  'custom',
];

export function DashboardPage() {
  const { groupId, setGroupId, period, setPeriod } = useFilterStore();
  const [activeTab, setActiveTab] = useState<DashboardTab>('expenses');

  const today = useMemo(() => todayYmd(), []);
  const defaultMonth = useMemo(() => resolvePeriodRange('month', today), [today]);
  const [customStart, setCustomStart] = useState(defaultMonth.start);
  const [customEnd, setCustomEnd] = useState(defaultMonth.end);

  const range = useMemo(() => {
    if (period === 'custom') {
      return customEnd >= customStart
        ? { start: customStart, end: customEnd }
        : { start: customEnd, end: customStart };
    }
    return resolvePeriodRange(period, today);
  }, [period, customStart, customEnd, today]);

  // En P&L por defecto solo incluimos grupos 'business'; eventos y personales son opcionales.
  const [selectedEventIds, setSelectedEventIds] = useState<string[]>([]);
  const [includePersonal, setIncludePersonal] = useState(false);
  const [selectedPocketId, setSelectedPocketId] = useState<string>('all');

  const {
    isLoading,
    groups,
    categories,
    pockets,
    settings,
    analytics,
    pnl,
    pocketAnalytics,
    budgetEvaluations,
  } = useDashboardData({
    analyticsStart: range.start,
    analyticsEnd: range.end,
    analyticsGroupId: groupId,
    pocketId: selectedPocketId,
    pnlStart: range.start,
    pnlEnd: range.end,
    pnlExtraEventGroupIds: selectedEventIds,
    pnlIncludePersonal: includePersonal,
  });

  const activeGroups = useMemo(
    () => groups.filter((g) => !g.isArchived),
    [groups],
  );
  const groupsById = useMemo(
    () => new Map(groups.map((g) => [g.id, g])),
    [groups],
  );
  const categoriesById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const businessGroupIds = useMemo(
    () => groups.filter((g) => g.groupKind === 'business').map((g) => g.id),
    [groups],
  );
  const eventGroups = useMemo(
    () => activeGroups.filter((g) => g.groupKind === 'event'),
    [activeGroups],
  );

  // Limpia eventIds si algún grupo fue archivado o eliminado
  useEffect(() => {
    if (selectedEventIds.length === 0) return;
    const valid = new Set(eventGroups.map((g) => g.id));
    if (selectedEventIds.some((id) => !valid.has(id))) {
      setSelectedEventIds((prev) => prev.filter((id) => valid.has(id)));
    }
  }, [eventGroups, selectedEventIds]);

  const effectivePnl = pnl;
  const currency = settings.baseCurrency;
  const activePockets = useMemo(
    () => pockets.filter((p) => !p.isArchived),
    [pockets],
  );
  const selectedPocket = useMemo(
    () =>
      selectedPocketId !== 'all'
        ? activePockets.find((p) => p.id === selectedPocketId)
        : undefined,
    [activePockets, selectedPocketId],
  );

  const toggleEventGroup = (eventGroupId: string) => {
    setSelectedEventIds((prev) =>
      prev.includes(eventGroupId)
        ? prev.filter((id) => id !== eventGroupId)
        : [...prev, eventGroupId],
    );
  };

  return (
    <AppShell
      title="Tableros"
      subtitle="Análisis de gastos, presupuestos y ganancias reales"
      rightSlot={
        <StatusBadge
          tone="info"
          label={`${range.start} → ${range.end}`}
          className="hidden sm:inline-flex"
        />
      }
    >
      <div className="space-y-4">
        {/* Selector de pestaña principal */}
        <div
          role="tablist"
          aria-label="Vistas del tablero"
          className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#EDF1F7] p-1 border border-slate-200"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'expenses'}
            onClick={() => setActiveTab('expenses')}
            className={[
              'min-h-11 rounded-xl px-2 text-xs sm:text-sm font-medium leading-tight transition-executive cursor-pointer',
              activeTab === 'expenses'
                ? 'bg-[#0E6F55] text-white font-semibold shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]',
            ].join(' ')}
          >
            Análisis de Gastos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pockets'}
            onClick={() => setActiveTab('pockets')}
            className={[
              'min-h-11 rounded-xl px-2 text-xs sm:text-sm font-medium leading-tight transition-executive cursor-pointer',
              activeTab === 'pockets'
                ? 'bg-[#0E6F55] text-white font-semibold shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]',
            ].join(' ')}
          >
            Bolsas de Ingreso
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'pnl'}
            onClick={() => setActiveTab('pnl')}
            className={[
              'min-h-11 rounded-xl px-2 text-xs sm:text-sm font-medium leading-tight transition-executive cursor-pointer',
              activeTab === 'pnl'
                ? 'bg-[#0E6F55] text-white font-semibold shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]',
            ].join(' ')}
          >
            Ganancias y Pérdidas (P&L)
          </button>
        </div>

        {/* Selector de periodo compartido */}
        <Card className="space-y-3 p-3.5">
          <div
            role="group"
            aria-label="Periodo del tablero"
            className="flex gap-2 overflow-x-auto pb-1"
          >
            {PRESET_ORDER.map((preset) => {
              const selected = period === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPeriod(preset)}
                  className={[
                    'min-h-10 px-3.5 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-executive cursor-pointer',
                    selected
                      ? 'bg-[#0E6F55] text-white font-semibold shadow-xs'
                      : 'bg-[#F8FAFC] text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                  ].join(' ')}
                >
                  {PERIOD_LABELS[preset]}
                </button>
              );
            })}
          </div>

          {period === 'custom' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <TextField
                label="Desde"
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
              <TextField
                label="Hasta"
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </div>
          ) : null}
        </Card>

        {isLoading ? (
          <Card className="py-10 text-center text-sm text-[#64748B]">
            Calculando indicadores…
          </Card>
        ) : activeTab === 'expenses' && analytics ? (
          <div className="space-y-4">
            {/* Filtro de grupo para gastos */}
            <div
              role="group"
              aria-label="Filtrar análisis por grupo"
              className="flex gap-2 overflow-x-auto pb-1"
            >
              <button
                type="button"
                onClick={() => setGroupId('all')}
                className={[
                  'min-h-10 px-3.5 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-executive cursor-pointer',
                  groupId === 'all'
                    ? 'bg-emerald-50 text-[#0E6F55] border border-emerald-200 font-semibold'
                    : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                ].join(' ')}
              >
                Todos los grupos
              </button>
              {activeGroups.map((g) => {
                const selected = groupId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGroupId(g.id)}
                    className={[
                      'min-h-10 px-3.5 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-executive cursor-pointer',
                      selected
                        ? 'bg-emerald-50 text-[#0E6F55] border border-emerald-200 font-semibold'
                        : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                    ].join(' ')}
                  >
                    {g.name}
                  </button>
                );
              })}
            </div>

            {/* Hero KPI de Gastos */}
            <HeroCard className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-emerald-100/80">
                    Total gastado en el periodo
                  </p>
                  <p className="mt-1 text-3xl font-bold font-mono-tabular text-white">
                    {formatMoney(analytics.totalMinor, currency)}
                  </p>
                </div>

                {analytics.changePct !== null ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                    {analytics.changePct > 0 ? (
                      <ArrowUpRight className="h-3.5 w-3.5 text-amber-200" aria-hidden="true" />
                    ) : (
                      <ArrowDownRight className="h-3.5 w-3.5 text-emerald-200" aria-hidden="true" />
                    )}
                    {analytics.changePct > 0 ? '+' : ''}
                    {analytics.changePct.toFixed(1)}% vs periodo previo
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs text-emerald-100">
                    Sin base previa comparable
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/15">
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-xs text-emerald-100/80">Promedio diario</p>
                  <p className="mt-1 text-base font-semibold font-mono-tabular text-white">
                    {formatMoney(analytics.dailyAverageMinor, currency)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-xs text-emerald-100/80">Movimientos</p>
                  <p className="mt-1 text-base font-semibold font-mono-tabular text-white">
                    {analytics.expenseCount}
                  </p>
                </div>
              </div>
            </HeroCard>

            {/* Tendencia */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Tendencia de gasto
                </h2>
                <span className="text-xs text-[#64748B]">
                  {analytics.granularity === 'month' ? 'Por mes' : 'Por día'}
                </span>
              </div>
              <TrendChart points={analytics.timeline} currency={currency} />
            </Card>

            {/* Desglose por categoría */}
            <Card className="space-y-3">
              <h2 className="text-base font-semibold text-[#0F172A]">
                Gastos por categoría
              </h2>
              <CategoryBreakdownChart
                items={analytics.byCategory}
                totalMinor={analytics.totalMinor}
                currency={currency}
              />
            </Card>

            {/* Presupuestos activos (RF-06) */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Presupuestos activos
                </h2>
                <Link
                  to="/gestion"
                  className="text-xs font-semibold text-[#0E6F55] hover:underline"
                >
                  Configurar en Gestión →
                </Link>
              </div>
              <GroupBudgetBars
                evaluations={budgetEvaluations}
                groupsById={groupsById}
                categoriesById={categoriesById}
                currency={currency}
              />
            </Card>

            {/* Distribución por grupo + Top comercios + Medios de pago */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Distribución por grupo
                </h2>
                {analytics.byGroup.length === 0 ? (
                  <p className="text-sm text-[#64748B]">
                    Sin movimientos en los grupos seleccionados.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {analytics.byGroup.map((g) => (
                      <li key={g.groupId} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-[#0F172A]">
                            {g.name}
                          </span>
                          <span className="font-mono-tabular font-semibold text-[#0F172A]">
                            {formatMoney(g.amountMinor, currency)} ({g.pct.toFixed(1)}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, g.pct)}%`,
                              backgroundColor: g.color,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card className="space-y-3">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Top comercios y medios de pago
                </h2>
                {analytics.topMerchants.length === 0 ? (
                  <p className="text-sm text-[#64748B]">
                    Sin comercios registrados en este periodo.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <ul className="space-y-1.5">
                      {analytics.topMerchants.map((m) => (
                        <li
                          key={m.merchant}
                          className="flex items-center justify-between text-xs rounded-xl bg-[#F8FAFC] px-3 py-2"
                        >
                          <span className="font-medium text-[#0F172A] truncate">
                            {m.merchant}{' '}
                            <span className="text-[#64748B]">({m.count})</span>
                          </span>
                          <span className="font-mono-tabular font-semibold text-[#0F172A] shrink-0">
                            {formatMoney(m.amountMinor, currency)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {analytics.byPaymentMethod.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                        {analytics.byPaymentMethod.map((pm) => (
                          <span
                            key={pm.method}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-[#334155]"
                          >
                            <span>{PAYMENT_METHOD_LABELS[pm.method]}:</span>
                            <span className="font-mono-tabular font-semibold">
                              {pm.pct.toFixed(0)}%
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                )}
              </Card>
            </div>
          </div>
        ) : activeTab === 'pockets' && pocketAnalytics ? (
          <div className="space-y-4">
            {/* Filtro de bolsa + enlace a administración */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div
                role="group"
                aria-label="Filtrar análisis por bolsa de ingreso"
                className="flex gap-2 overflow-x-auto pb-1"
              >
                <button
                  type="button"
                  onClick={() => setSelectedPocketId('all')}
                  className={[
                    'min-h-10 px-3.5 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-executive cursor-pointer',
                    selectedPocketId === 'all'
                      ? 'bg-emerald-50 text-[#0E6F55] border border-emerald-200 font-semibold'
                      : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                  ].join(' ')}
                >
                  Todas las bolsas
                </button>
                {activePockets.map((pocket) => {
                  const selected = selectedPocketId === pocket.id;
                  const Icon = getIcon(pocket.icon);
                  return (
                    <button
                      key={pocket.id}
                      type="button"
                      onClick={() => setSelectedPocketId(pocket.id)}
                      className={[
                        'inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-executive cursor-pointer',
                        selected
                          ? 'bg-emerald-50 text-[#0E6F55] border border-emerald-200 font-semibold'
                          : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                      ].join(' ')}
                    >
                      <Icon
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: pocket.color }}
                        aria-hidden="true"
                      />
                      <span>{pocket.name}</span>
                    </button>
                  );
                })}
              </div>

              <Link
                to="/perfil/bolsas"
                className="text-xs font-semibold text-[#0E6F55] hover:underline shrink-0"
              >
                Administrar bolsas →
              </Link>
            </div>

            {/* Hero Saldo disponible en bolsas */}
            <HeroCard className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-emerald-100/80">
                    {selectedPocket
                      ? `Saldo disponible · ${selectedPocket.name}`
                      : 'Saldo disponible en bolsas'}
                  </p>
                  <p className="mt-1 text-3xl font-bold font-mono-tabular text-white">
                    {pocketAnalytics.totalCumulativeBalanceMinor < 0 ? '-' : ''}
                    {formatMoney(
                      Math.abs(pocketAnalytics.totalCumulativeBalanceMinor),
                      currency,
                    )}
                  </p>
                </div>

                <span className="inline-flex items-center rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
                  {pocketAnalytics.scopedRows.length}{' '}
                  {pocketAnalytics.scopedRows.length === 1 ? 'bolsa' : 'bolsas'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15 text-xs">
                <div>
                  <p className="text-emerald-100/75">Ingresos periodo</p>
                  <p className="font-semibold font-mono-tabular text-white">
                    +{formatMoney(pocketAnalytics.totalPeriodIncomesMinor, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-emerald-100/75">Gastos desde bolsas</p>
                  <p className="font-semibold font-mono-tabular text-white">
                    -{formatMoney(pocketAnalytics.totalPeriodExpensesMinor, currency)}
                  </p>
                </div>
                <div>
                  <p className="text-emerald-100/75">Retención periodo</p>
                  <p className="font-semibold font-mono-tabular text-white">
                    {pocketAnalytics.overallRetentionRatePct !== null
                      ? `${pocketAnalytics.overallRetentionRatePct.toFixed(1)}%`
                      : '—'}
                  </p>
                </div>
              </div>
            </HeroCard>

            {/* KPIs estadísticos 2x2 */}
            <div className="grid grid-cols-2 gap-3">
              <Card>
                <p className="text-xs text-[#64748B]">Flujo neto del periodo</p>
                <p
                  className={[
                    'mt-1 text-xl font-bold font-mono-tabular',
                    pocketAnalytics.totalPeriodNetMinor < 0
                      ? 'text-[#DC2626]'
                      : 'text-[#059669]',
                  ].join(' ')}
                >
                  {formatSignedMoney(pocketAnalytics.totalPeriodNetMinor, currency)}
                </p>
              </Card>
              <Card className="space-y-1">
                <p className="text-xs text-[#64748B]">Tasa de consumo</p>
                <p className="text-xl font-bold font-mono-tabular text-[#0F172A]">
                  {pocketAnalytics.overallConsumptionRatePct !== null
                    ? `${pocketAnalytics.overallConsumptionRatePct.toFixed(1)}%`
                    : '—'}
                </p>
                <StatusBadge
                  tone={
                    pocketAnalytics.overallConsumptionRatePct === null
                      ? 'neutral'
                      : pocketAnalytics.overallConsumptionRatePct > 100
                        ? 'danger'
                        : pocketAnalytics.overallConsumptionRatePct >= 80
                          ? 'warning'
                          : 'success'
                  }
                  label={
                    pocketAnalytics.overallConsumptionRatePct === null
                      ? 'Sin ingresos'
                      : pocketAnalytics.overallConsumptionRatePct > 100
                        ? 'Sobregiro'
                        : pocketAnalytics.overallConsumptionRatePct >= 80
                          ? 'Alto consumo'
                          : 'Saludable'
                  }
                />
              </Card>
              <Card>
                <p className="text-xs text-[#64748B]">Movimientos en bolsas</p>
                <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F172A]">
                  {pocketAnalytics.totalPeriodIncomeCount +
                    pocketAnalytics.totalPeriodExpenseCount}
                </p>
                <p className="text-[11px] text-[#64748B] font-mono-tabular">
                  {pocketAnalytics.totalPeriodIncomeCount} ingresos ·{' '}
                  {pocketAnalytics.totalPeriodExpenseCount} gastos
                </p>
              </Card>
              <Card>
                <p className="text-xs text-[#64748B]">Ticket promedio gasto</p>
                <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F172A]">
                  {formatMoney(pocketAnalytics.averageExpenseMinor, currency)}
                </p>
              </Card>
            </div>

            {/* Gráfica 1: Comparativa por bolsa */}
            <Card className="space-y-3">
              <div>
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Comparativa por bolsa (Ingresos vs. Gastos)
                </h3>
                <p className="text-xs text-[#64748B]">
                  Entradas recibidas frente a gastos ejecutados en el periodo.
                </p>
              </div>
              <PocketComparisonChart
                rows={pocketAnalytics.rows}
                currency={currency}
              />
            </Card>

            {/* Gráfica 2: Evolución temporal del flujo */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    Evolución del flujo de bolsas
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Comportamiento {pocketAnalytics.granularity === 'month' ? 'mensual' : 'diario'}{' '}
                    {selectedPocket ? `en ${selectedPocket.name}` : 'consolidado'}
                  </p>
                </div>
              </div>
              <PocketFlowTrendChart
                points={pocketAnalytics.byPeriod}
                currency={currency}
              />
            </Card>

            {/* Salud y desglose por bolsa */}
            <Card className="space-y-3">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                Comportamiento y salud por bolsa
              </h3>
              {pocketAnalytics.scopedRows.length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  Aún no hay bolsas configuradas para analizar.
                </p>
              ) : (
                <div className="space-y-3">
                  {pocketAnalytics.scopedRows.map((row) => {
                    const Icon = getIcon(row.pocket.icon);
                    const pctBar =
                      row.consumptionRatePct !== null
                        ? Math.min(100, Math.max(0, row.consumptionRatePct))
                        : row.periodExpensesMinor > 0
                          ? 100
                          : 0;
                    const badgeTone: BadgeTone =
                      row.healthStatus === 'deficit'
                        ? 'danger'
                        : row.healthStatus === 'warning'
                          ? 'warning'
                          : row.healthStatus === 'healthy'
                            ? 'success'
                            : 'neutral';
                    const badgeLabel =
                      row.healthStatus === 'deficit'
                        ? 'Déficit'
                        : row.healthStatus === 'warning'
                          ? 'En límite'
                          : row.healthStatus === 'healthy'
                            ? 'Saludable'
                            : 'Sin actividad';

                    return (
                      <div
                        key={row.pocket.id}
                        className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="h-9 w-9 rounded-2xl flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${row.pocket.color}1F` }}
                            >
                              <Icon
                                className="h-4 w-4"
                                style={{ color: row.pocket.color }}
                                aria-hidden="true"
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-bold text-[#0F172A] truncate">
                                  {row.pocket.name}
                                </span>
                                <StatusBadge tone={badgeTone} label={badgeLabel} />
                              </div>
                              <p className="text-[11px] text-[#64748B] font-mono-tabular">
                                {row.incomeSharePct.toFixed(0)}% de ingresos ·{' '}
                                {row.expenseSharePct.toFixed(0)}% de gastos
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <span className="block text-[10px] uppercase tracking-wider text-[#64748B]">
                              Disponible
                            </span>
                            <span
                              className={[
                                'text-sm font-bold font-mono-tabular',
                                row.cumulativeBalanceMinor < 0
                                  ? 'text-[#DC2626]'
                                  : 'text-[#059669]',
                              ].join(' ')}
                            >
                              {row.cumulativeBalanceMinor < 0 ? '-' : ''}
                              {formatMoney(
                                Math.abs(row.cumulativeBalanceMinor),
                                currency,
                              )}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-mono-tabular text-[#475569]">
                            <span>
                              +{formatMoney(row.periodIncomesMinor, currency)} / -
                              {formatMoney(row.periodExpensesMinor, currency)}
                            </span>
                            <span>
                              Consumo:{' '}
                              {row.consumptionRatePct !== null
                                ? `${row.consumptionRatePct.toFixed(1)}%`
                                : row.periodExpensesMinor > 0
                                  ? 'Sin ingresos'
                                  : '0%'}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className={[
                                'h-full rounded-full transition-executive',
                                row.healthStatus === 'deficit'
                                  ? 'bg-[#DC2626]'
                                  : row.healthStatus === 'warning'
                                    ? 'bg-[#D97706]'
                                    : 'bg-[#0E6F55]',
                              ].join(' ')}
                              style={{ width: `${pctBar}%` }}
                            />
                          </div>
                        </div>

                        {row.topCategories.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                            <span className="text-[#64748B]">En qué se gastó:</span>
                            {row.topCategories.map((cat) => (
                              <span
                                key={cat.categoryId}
                                className="inline-flex items-center gap-1 rounded-full bg-white border border-slate-200 px-2 py-0.5 font-medium text-[#0F172A]"
                              >
                                <span
                                  className="h-2 w-2 rounded-full shrink-0"
                                  style={{ backgroundColor: cat.color }}
                                />
                                <span>{cat.name}</span>
                                <span className="font-mono-tabular text-[#64748B]">
                                  {cat.pct.toFixed(0)}%
                                </span>
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {pocketAnalytics.unassignedPeriodIncomesMinor > 0 ||
            pocketAnalytics.unassignedPeriodExpensesMinor > 0 ? (
              <Card className="bg-[#F8FAFC] space-y-1.5">
                <p className="text-xs font-semibold text-[#0F172A]">
                  Movimientos del periodo sin bolsa asignada
                </p>
                <p className="text-xs text-[#64748B] font-mono-tabular">
                  Ingresos sin bolsa: +{formatMoney(pocketAnalytics.unassignedPeriodIncomesMinor, currency)} ·
                  Gastos sin bolsa: -{formatMoney(pocketAnalytics.unassignedPeriodExpensesMinor, currency)}
                </p>
              </Card>
            ) : null}
          </div>
        ) : effectivePnl ? (
          <div className="space-y-4">
            {/* Alcance del P&L (RF-20) */}
            <Card className="space-y-3 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal
                    className="h-4 w-4 text-[#0E6F55]"
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                    Alcance del cruce P&amp;L
                  </span>
                </div>
                <StatusBadge
                  tone="success"
                  label={`${businessGroupIds.length} negocio base`}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {eventGroups.map((evGroup) => {
                  const selected = selectedEventIds.includes(evGroup.id);
                  return (
                    <button
                      key={evGroup.id}
                      type="button"
                      onClick={() => toggleEventGroup(evGroup.id)}
                      className={[
                        'min-h-9 px-3 rounded-full text-xs font-medium transition-executive cursor-pointer',
                        selected
                          ? 'bg-amber-50 text-amber-800 border border-amber-300 font-semibold'
                          : 'bg-[#F8FAFC] text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                      ].join(' ')}
                    >
                      {selected ? '✓ ' : '+ '}
                      {evGroup.name}
                    </button>
                  );
                })}

                <label className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-medium text-[#334155] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePersonal}
                    onChange={(e) => setIncludePersonal(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#0E6F55]"
                  />
                  <span>Incluir gastos personales</span>
                </label>
              </div>
            </Card>

            {/* Hero P&L */}
            <HeroCard className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-emerald-100/80">
                    Resultado neto en caja
                  </p>
                  <p className="mt-1 text-3xl font-bold font-mono-tabular text-white">
                    {formatSignedMoney(
                      effectivePnl.summary.cashNetProfitMinor,
                      currency,
                    )}
                  </p>
                </div>

                {effectivePnl.summary.cashNetProfitMinor > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 border border-emerald-200/40 px-3 py-1 text-xs font-semibold text-white">
                    <TrendingUp className="h-4 w-4" aria-hidden="true" />
                    Ganancia neta
                    {effectivePnl.summary.cashMarginPct !== null
                      ? ` (${effectivePnl.summary.cashMarginPct.toFixed(1)}%)`
                      : ''}
                  </span>
                ) : effectivePnl.summary.cashNetProfitMinor < 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/30 border border-red-200/50 px-3 py-1 text-xs font-semibold text-white">
                    <TrendingDown className="h-4 w-4" aria-hidden="true" />
                    Pérdida operativa
                    {effectivePnl.summary.cashMarginPct !== null
                      ? ` (${effectivePnl.summary.cashMarginPct.toFixed(1)}%)`
                      : ''}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
                    <Briefcase className="h-4 w-4" aria-hidden="true" />
                    Punto de equilibrio
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/15">
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-xs text-emerald-100/80">
                    Proyectado (según ventas facturadas)
                  </p>
                  <p className="mt-1 text-base font-semibold font-mono-tabular text-white">
                    {formatSignedMoney(
                      effectivePnl.summary.projectedNetProfitMinor,
                      currency,
                    )}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/10 p-3">
                  <p className="text-xs text-emerald-100/80">
                    Ventas facturadas vs cobrado
                  </p>
                  <p className="mt-1 text-sm font-semibold font-mono-tabular text-emerald-100">
                    {formatMoney(effectivePnl.summary.billedSalesMinor, currency)}{' '}
                    · {effectivePnl.orderCount}{' '}
                    {effectivePnl.orderCount === 1 ? 'pedido' : 'pedidos'}
                  </p>
                </div>
              </div>
            </HeroCard>

            {/* Desglose de pérdida si cashNetProfitMinor < 0 */}
            {effectivePnl.summary.cashNetProfitMinor < 0 ? (
              <Card
                className="border-red-200 bg-red-50/70 space-y-2.5"
                role="status"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="h-5 w-5 text-[#DC2626] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="text-sm font-semibold text-[#991B1B]">
                      Desglose de pérdida en caja:{' '}
                      <span className="font-mono-tabular">
                        {formatMoney(
                          Math.abs(effectivePnl.summary.cashNetProfitMinor),
                          currency,
                        )}
                      </span>
                    </h2>
                    <p className="text-xs text-[#7F1D1D]">
                      Los gastos incluidos superaron los cobros efectivos en este
                      periodo. Principales rubros de egreso:
                    </p>
                  </div>
                </div>

                {effectivePnl.topExpenseCategories.length > 0 ? (
                  <ul className="space-y-1.5 pl-7">
                    {effectivePnl.topExpenseCategories.slice(0, 3).map((cat) => (
                      <li
                        key={cat.categoryId}
                        className="flex items-center justify-between text-xs text-[#7F1D1D]"
                      >
                        <span>
                          {cat.name} ({cat.pct.toFixed(1)}%)
                        </span>
                        <span className="font-mono-tabular font-semibold">
                          {formatMoney(cat.amountMinor, currency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </Card>
            ) : null}

            {/* 4 KPIs P&L */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card className="p-3.5 space-y-1">
                <p className="text-xs text-[#64748B]">Ingresos cobrados</p>
                <p className="text-base sm:text-lg font-bold font-mono-tabular text-[#0E6F55]">
                  {formatMoney(
                    effectivePnl.summary.collectedRevenueMinor,
                    currency,
                  )}
                </p>
              </Card>
              <Card className="p-3.5 space-y-1">
                <p className="text-xs text-[#64748B]">Gastos incluidos</p>
                <p className="text-base sm:text-lg font-bold font-mono-tabular text-[#EA580C]">
                  {formatMoney(
                    effectivePnl.summary.totalExpensesMinor,
                    currency,
                  )}
                </p>
              </Card>
              <Card className="p-3.5 space-y-1">
                <p className="text-xs text-[#64748B]">Saldo por cobrar</p>
                <p className="text-base sm:text-lg font-bold font-mono-tabular text-[#0F172A]">
                  {formatMoney(
                    effectivePnl.summary.accountsReceivableMinor,
                    currency,
                  )}
                </p>
              </Card>
              <Card className="p-3.5 space-y-1">
                <p className="text-xs text-[#64748B]">Ticket promedio</p>
                <p className="text-base sm:text-lg font-bold font-mono-tabular text-[#0F172A]">
                  {formatMoney(effectivePnl.averageTicketMinor, currency)}
                </p>
              </Card>
            </div>

            {/* Gráfica Ingresos vs Gastos */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Ingresos cobrados vs Gastos
                </h2>
                <span className="text-xs text-[#64748B]">
                  {effectivePnl.granularity === 'month' ? 'Por mes' : 'Por día'}
                </span>
              </div>
              <PnlComparisonChart
                points={effectivePnl.byPeriod}
                currency={currency}
              />
            </Card>

            {/* Rentabilidad por pedido */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Rentabilidad directa por pedido
                </h2>
                <Link
                  to="/pedidos"
                  className="text-xs font-semibold text-[#0E6F55] hover:underline"
                >
                  Ver pedidos →
                </Link>
              </div>

              {effectivePnl.orderProfitabilities.length === 0 ? (
                <p className="text-sm text-[#64748B]">
                  No hay pedidos activos registrados en este rango de fechas.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {effectivePnl.orderProfitabilities.map((row) => {
                    const statusTone = ORDER_STATUS_TONES[row.status];
                    const statusLabel = ORDER_STATUS_LABELS[row.status];
                    return (
                      <Link
                        key={row.orderId}
                        to={`/pedidos/${row.orderId}`}
                        className="block rounded-2xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-50 p-3.5 transition-executive"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold text-[#0F172A] truncate">
                                {row.orderNumber} · {row.customerName}
                              </span>
                              <StatusBadge
                                tone={statusTone}
                                label={statusLabel}
                              />
                            </div>
                            <p className="text-xs text-[#64748B] mt-0.5">
                              Pedido: {row.orderedOn}
                              {row.deliveryOn ? ` · Entrega: ${row.deliveryOn}` : ''}
                            </p>
                          </div>

                          <div className="text-right">
                            <p className="text-[11px] uppercase tracking-wider text-[#64748B]">
                              Margen directo
                            </p>
                            <p
                              className={[
                                'text-sm font-bold font-mono-tabular',
                                row.directMarginMinor >= 0
                                  ? 'text-[#0E6F55]'
                                  : 'text-[#DC2626]',
                              ].join(' ')}
                            >
                              {formatSignedMoney(row.directMarginMinor, currency)}
                            </p>
                          </div>
                        </div>

                        <div className="mt-2 pt-2 border-t border-slate-200/70 grid grid-cols-3 gap-2 text-xs">
                          <div>
                            <span className="text-[#64748B] block">Venta</span>
                            <span className="font-mono-tabular font-medium text-[#0F172A]">
                              {formatMoney(row.totalAmountMinor, currency)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#64748B] block">Cobrado</span>
                            <span className="font-mono-tabular font-medium text-[#0E6F55]">
                              {formatMoney(row.paidConfirmedMinor, currency)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[#64748B] block">
                              Costo directo
                            </span>
                            <span className="font-mono-tabular font-medium text-[#EA580C]">
                              {formatMoney(row.directExpensesMinor, currency)}
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
