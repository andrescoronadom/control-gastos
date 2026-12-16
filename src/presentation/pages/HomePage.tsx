import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Mic,
  PenLine,
  Plus,
  User,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCloudSync } from '../../app/cloud-sync-context';
import { useDatabase } from '../../app/database-context';
import { buildUnifiedTimeline } from '../../domain/services/calendar-aggregator';
import {
  computeHomeBalance,
  computePinnedCategorySummaries,
  formatBalanceMoney,
  MASKED_MONEY,
} from '../../domain/services/home-balance';
import { formatMoney } from '../../domain/services/money';
import { resolveMonthRange } from '../../domain/services/period';
import { ExpenseRow } from '../components/expenses/ExpenseRow';
import { PinnedCategoriesRow } from '../components/home/PinnedCategoriesRow';
import { IncomeRow } from '../components/incomes/IncomeRow';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card, HeroCard } from '../components/ui/Card';
import { FilterChip } from '../components/ui/FilterChip';
import { MonthNavigator } from '../components/ui/MonthNavigator';
import { QuickActionDock } from '../components/ui/QuickActionDock';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useCategories } from '../hooks/useCategories';
import { useDashboardData } from '../hooks/useDashboardData';
import { useExpensesInRange } from '../hooks/useExpenses';
import { useGroups } from '../hooks/useGroups';
import { useIncomePockets } from '../hooks/useIncomePockets';
import { useIncomesInRange } from '../hooks/useIncomes';
import { useOrders } from '../hooks/useOrders';
import { useSettings } from '../hooks/useSettings';
import { useFilterStore } from '../state/filter-store';

function resolveFirstName(
  displayName: string | undefined,
  email: string | undefined,
  metadata: Record<string, unknown> | undefined,
): string {
  const metaFullName = metadata?.full_name ?? metadata?.name;
  const raw =
    (typeof displayName === 'string' && displayName.trim()) ||
    (typeof metaFullName === 'string' && metaFullName.trim()) ||
    (typeof email === 'string' && email.split('@')[0]?.trim()) ||
    '';
  if (!raw) return '';
  return raw.split(/\s+/)[0] ?? '';
}

export function HomePage() {
  const { repos } = useDatabase();
  const cloud = useCloudSync();
  const { groupId, setGroupId, selectedYm, setSelectedYm, buildQueryString } =
    useFilterStore();
  const { settings } = useSettings();
  const { allGroups, activeGroups } = useGroups();
  const { allCategories, activeCategories } = useCategories();
  const { pocketsById } = useIncomePockets();

  const [showBreakdown, setShowBreakdown] = useState(false);

  const monthRange = useMemo(() => resolveMonthRange(selectedYm), [selectedYm]);
  const { expenses: monthExpenses } = useExpensesInRange(
    monthRange.start,
    monthRange.end,
  );
  const { incomes: monthIncomes } = useIncomesInRange(
    monthRange.start,
    monthRange.end,
    groupId,
  );
  const { orders, paymentsByOrder } = useOrders();
  const flatOrderPayments = useMemo(
    () => Array.from(paymentsByOrder.values()).flat(),
    [paymentsByOrder],
  );

  const groupsById = useMemo(
    () => new Map(allGroups.map((g) => [g.id, g])),
    [allGroups],
  );
  const categoriesById = useMemo(
    () => new Map(allCategories.map((c) => [c.id, c])),
    [allCategories],
  );
  const selectedGroup =
    groupId !== 'all' ? groupsById.get(groupId) : undefined;

  const businessGroupIds = useMemo(
    () => allGroups.filter((g) => g.groupKind === 'business').map((g) => g.id),
    [allGroups],
  );

  const { budgetEvaluations } = useDashboardData({
    analyticsStart: monthRange.start,
    analyticsEnd: monthRange.end,
    analyticsGroupId: groupId,
    pnlStart: monthRange.start,
    pnlEnd: monthRange.end,
    pnlIncludedGroupIds: businessGroupIds,
  });

  const activeGroupBudget = useMemo(
    () =>
      groupId !== 'all'
        ? budgetEvaluations.find(
            (ev) =>
              ev.budget.targetType === 'group' && ev.budget.targetId === groupId,
          )
        : budgetEvaluations[0],
    [budgetEvaluations, groupId],
  );

  const balance = useMemo(
    () =>
      computeHomeBalance({
        expenses: monthExpenses,
        incomes: monthIncomes,
        orders,
        orderPayments: flatOrderPayments,
        start: monthRange.start,
        end: monthRange.end,
        groupId,
      }),
    [
      monthExpenses,
      monthIncomes,
      orders,
      flatOrderPayments,
      monthRange.start,
      monthRange.end,
      groupId,
    ],
  );

  const pinnedIds = settings.pinnedCategoryIds ?? [];
  const pinnedSummaries = useMemo(
    () =>
      computePinnedCategorySummaries({
        pinnedCategoryIds: pinnedIds,
        categoriesById,
        expenses: monthExpenses,
        groupId,
        budgetEvaluations,
      }),
    [pinnedIds, categoriesById, monthExpenses, groupId, budgetEvaluations],
  );

  const homeDisplayMode = settings.homeDisplayMode ?? 'both';

  const recentItems = useMemo(() => {
    const timeline = buildUnifiedTimeline({
      expenses: monthExpenses,
      incomes: monthIncomes,
      groupId,
    });
    const flat = timeline.flatMap((day) => day.items);
    const filtered =
      homeDisplayMode === 'expenses_only'
        ? flat.filter((item) => item.kind === 'expense')
        : homeDisplayMode === 'incomes_only'
          ? flat.filter((item) => item.kind === 'income')
          : flat;
    return filtered.slice(0, 5);
  }, [monthExpenses, monthIncomes, groupId, homeDisplayMode]);

  const privacyMode = Boolean(settings.privacyModeEnabled);
  const query = buildQueryString();

  const firstName = resolveFirstName(
    settings.displayName,
    cloud.user?.email,
    cloud.user?.user_metadata as Record<string, unknown> | undefined,
  );
  const headerTitle = firstName ? `Hola, ${firstName}` : 'Hola';
  const avatarInitial = firstName ? firstName.charAt(0).toUpperCase() : '';

  async function togglePrivacyMode() {
    await repos.settings.update({ privacyModeEnabled: !privacyMode });
  }

  async function handleSavePinned(nextIds: string[]) {
    await repos.settings.update({
      pinnedCategoryIds: nextIds.slice(0, 3),
    });
  }

  const quickGroups = [
    { id: 'all', label: 'Todos', color: undefined },
    ...activeGroups.map((g) => ({ id: g.id, label: g.name, color: g.color })),
  ];

  const dockItems = [
    {
      id: 'dock-expense',
      label: 'Gasto',
      icon: Plus,
      to: `/gastos/nuevo${query}`,
      highlighted: true,
    },
    {
      id: 'dock-income',
      label: 'Ingreso',
      icon: ArrowUpRight,
      to: `/ingresos/nuevo${query}`,
    },
    {
      id: 'dock-scan',
      label: 'Escanear',
      icon: Camera,
      to: `/escanear${query}`,
    },
    {
      id: 'dock-voice',
      label: 'Voz / Texto',
      icon: Mic,
      to: `/asistente${query}`,
    },
  ];

  return (
    <AppShell
      title={headerTitle}
      subtitle="Tus finanzas del mes · Personal & Emprendimiento"
      rightSlot={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void togglePrivacyMode()}
            aria-label={privacyMode ? 'Mostrar montos' : 'Ocultar montos'}
            aria-pressed={privacyMode}
            className="inline-flex items-center justify-center h-10 w-10 md:h-9 md:w-9 rounded-full bg-white border border-[#E6E8EC] text-[#525866] hover:text-[#111315] hover:bg-[#F4F5F7] transition-executive cursor-pointer"
          >
            {privacyMode ? (
              <EyeOff className="h-4 w-4 text-[#111315]" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {cloud.user ? (
            <button
              type="button"
              onClick={() => void cloud.syncNow()}
              aria-label="Sincronizar con la nube"
              className="cursor-pointer"
            >
              <StatusBadge
                tone={
                  cloud.status === 'error'
                    ? 'danger'
                    : cloud.status === 'offline'
                      ? 'warning'
                      : 'success'
                }
                label={
                  cloud.status === 'syncing'
                    ? 'Sincronizando…'
                    : cloud.status === 'offline'
                      ? 'Sin red'
                      : cloud.status === 'error'
                        ? 'Error nube'
                        : 'Nube activa'
                }
              />
            </button>
          ) : cloud.isConfigured ? (
            <Link to="/perfil">
              <StatusBadge tone="info" label="Conectar Google" />
            </Link>
          ) : (
            <StatusBadge tone="success" label="Local-First" />
          )}

          <Link
            to="/perfil"
            aria-label="Ir a Perfil"
            className="inline-flex items-center justify-center h-10 w-10 md:h-9 md:w-9 rounded-full bg-[#141517] text-[#C4F82A] font-display font-bold text-sm shadow-2xs hover:bg-[#222428] transition-executive shrink-0"
          >
            {avatarInitial ? (
              <span>{avatarInitial}</span>
            ) : (
              <User className="h-4 w-4" aria-hidden="true" />
            )}
          </Link>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Selector rápido de Grupo */}
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          role="group"
          aria-label="Filtrar grupo activo"
        >
          {quickGroups.map((group) => (
            <FilterChip
              key={group.id}
              tone="obsidian"
              active={groupId === group.id}
              dotColor={group.color}
              onClick={() => setGroupId(group.id)}
            >
              {group.label}
            </FilterChip>
          ))}
        </div>

        {/* Navegador de Mes */}
        <MonthNavigator ym={selectedYm} onChange={setSelectedYm} />

        {/* Hero Card Obsidian: Balance del mes + QuickActionDock */}
        <HeroCard variant="carbon" className="space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9BA1AE]">
                Balance del mes · {selectedGroup?.name ?? 'Todos'} (
                {settings.baseCurrency})
              </p>
              <p
                className="mt-1 text-3xl sm:text-4xl font-display font-bold font-mono-tabular text-white tracking-tight"
                aria-label={privacyMode ? 'Balance oculto' : undefined}
              >
                {formatBalanceMoney(
                  balance.balanceMinor,
                  settings.baseCurrency,
                  privacyMode,
                )}
              </p>
            </div>
            <span className="inline-flex items-center rounded-full bg-white/10 border border-white/10 px-3 py-1 text-xs font-medium text-white shrink-0">
              {balance.movementCount}{' '}
              {balance.movementCount === 1 ? 'movimiento' : 'movimientos'}
            </span>
          </div>

          <button
            type="button"
            aria-expanded={showBreakdown}
            onClick={() => setShowBreakdown((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 rounded-2xl bg-white/10 hover:bg-white/15 px-3.5 py-2.5 text-xs text-white/90 transition-executive cursor-pointer"
          >
            <span className="font-mono-tabular truncate">
              <span className="text-[#9BA1AE]">Ingresos </span>
              <strong className="text-[#C4F82A]">
                {privacyMode
                  ? MASKED_MONEY
                  : formatMoney(balance.totalIncomeMinor, settings.baseCurrency)}
              </strong>
              <span className="text-[#9BA1AE]"> · Gastos </span>
              <strong className="text-white">
                {privacyMode
                  ? MASKED_MONEY
                  : formatMoney(balance.totalExpenseMinor, settings.baseCurrency)}
              </strong>
            </span>
            {showBreakdown ? (
              <ChevronUp className="h-4 w-4 shrink-0 text-[#9BA1AE]" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0 text-[#9BA1AE]" aria-hidden="true" />
            )}
          </button>

          {showBreakdown ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5 text-xs">
              <div className="rounded-2xl bg-white/10 p-2.5">
                <span className="block text-[#9BA1AE]">Ingresos directos</span>
                <span className="font-mono-tabular font-semibold text-white">
                  {privacyMode
                    ? MASKED_MONEY
                    : formatMoney(balance.directIncomeMinor, settings.baseCurrency)}
                </span>
              </div>
              <div className="rounded-2xl bg-white/10 p-2.5">
                <span className="block text-[#9BA1AE]">Cobros de pedidos</span>
                <span className="font-mono-tabular font-semibold text-[#C4F82A]">
                  {privacyMode
                    ? MASKED_MONEY
                    : formatMoney(
                        balance.orderPaymentsIncomeMinor,
                        settings.baseCurrency,
                      )}
                </span>
              </div>
              <div className="rounded-2xl bg-white/10 p-2.5">
                <span className="block text-[#9BA1AE]">Gastos del mes</span>
                <span className="font-mono-tabular font-semibold text-white">
                  {privacyMode
                    ? MASKED_MONEY
                    : formatMoney(balance.totalExpenseMinor, settings.baseCurrency)}
                </span>
              </div>
            </div>
          ) : null}

          {activeGroupBudget ? (
            <div className="rounded-2xl bg-white/10 px-3.5 py-2.5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-white/85 truncate">
                  Presupuesto: {activeGroupBudget.budget.name}
                </span>
                <span className="font-mono-tabular font-semibold text-[#C4F82A] shrink-0">
                  {activeGroupBudget.pctUsed.toFixed(0)}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className={[
                    'h-full rounded-full transition-executive',
                    activeGroupBudget.status === 'exceeded'
                      ? 'bg-[#EF4444]'
                      : activeGroupBudget.status === 'warning'
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#C4F82A]',
                  ].join(' ')}
                  style={{
                    width: `${Math.min(100, Math.max(0, activeGroupBudget.pctUsed))}%`,
                  }}
                />
              </div>
            </div>
          ) : null}

          <QuickActionDock items={dockItems} />
        </HeroCard>

        {/* Categorías fijadas (+ Fijar categoría · máx. 3) */}
        <PinnedCategoriesRow
          summaries={pinnedSummaries}
          activeCategories={activeCategories}
          pinnedIds={pinnedIds}
          currency={settings.baseCurrency}
          privacyMode={privacyMode}
          queryString={query}
          onSavePinned={handleSavePinned}
        />

        {/* Últimos movimientos o estado vacío accionable */}
        {recentItems.length === 0 ? (
          <Card className="text-center py-8 space-y-4">
            <div className="space-y-1.5">
              <p className="text-sm font-display font-semibold text-[#111315]">
                {selectedGroup
                  ? `Aún no hay movimientos en ${selectedGroup.name}`
                  : 'Aún no hay movimientos en este mes'}
              </p>
              <p className="text-xs text-[#525866] max-w-sm mx-auto">
                {selectedGroup
                  ? 'Registra un ingreso o gasto en este grupo o cambia el filtro para ver tus demás movimientos.'
                  : 'Registra tu primer ingreso o gasto del mes para comenzar a ver el balance en tiempo real.'}
              </p>
            </div>

            {selectedGroup ? (
              <div>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setGroupId('all')}
                >
                  Ver todos
                </Button>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Link
                to={`/ingresos/nuevo${query}`}
                className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full bg-[#ECFDF3] border border-[#BBF7D0] text-xs font-semibold text-[#15803D] hover:bg-[#DCFCE7] transition-executive"
              >
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                <span>+ Ingreso</span>
              </Link>
              <Link
                to={`/gastos/nuevo${query}`}
                className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full bg-[#C4F82A] text-[#111315] text-on-lime text-xs font-semibold hover:bg-[#B5EA1E] transition-executive shadow-2xs"
              >
                <PenLine className="h-4 w-4" aria-hidden="true" />
                <span>+ Gasto</span>
              </Link>
              <Link
                to={`/asistente${query}`}
                className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full bg-white border border-[#E6E8EC] text-xs font-semibold text-[#111315] hover:bg-[#F4F5F7] transition-executive"
              >
                <Mic className="h-4 w-4 text-[#111315]" aria-hidden="true" />
                <span>Por voz o texto</span>
              </Link>
            </div>
          </Card>
        ) : (
          <section aria-label="Últimos movimientos" className="space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#868C98]">
                Últimos movimientos
              </h3>
              <Link
                to={`/movimientos${query}`}
                className="text-xs font-semibold text-[#111315] underline decoration-[#C4F82A] decoration-2 underline-offset-2 hover:opacity-80"
              >
                Ver todos →
              </Link>
            </div>
            <div className="space-y-2">
              {recentItems.map((item) =>
                item.kind === 'expense' ? (
                  <ExpenseRow
                    key={item.id}
                    expense={item.expense}
                    groupsById={groupsById}
                    categoriesById={categoriesById}
                    activeGroupId={groupId}
                    queryString={query}
                    showDate
                    hideAmount={privacyMode}
                  />
                ) : (
                  <IncomeRow
                    key={item.id}
                    income={item.income}
                    groupsById={groupsById}
                    pocketsById={pocketsById}
                    queryString={query}
                    showDate
                    hideAmount={privacyMode}
                  />
                ),
              )}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
