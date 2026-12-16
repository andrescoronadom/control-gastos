import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Database,
  Eye,
  EyeOff,
  FileText,
  Menu,
  Mic,
  PenLine,
  Plus,
  Repeat,
  Tag,
  Target,
  User,
  Wallet,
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
import { calculateOrderBalance } from '../../domain/services/order-balance';
import { resolveMonthRange } from '../../domain/services/period';
import { ExpenseRow } from '../components/expenses/ExpenseRow';
import { PinnedCategoriesRow } from '../components/home/PinnedCategoriesRow';
import { IncomeRow } from '../components/incomes/IncomeRow';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { FilterChip } from '../components/ui/FilterChip';
import { MonthNavigator } from '../components/ui/MonthNavigator';
import { QuickActionDock } from '../components/ui/QuickActionDock';
import { useCategories } from '../hooks/useCategories';
import { useDashboardData } from '../hooks/useDashboardData';
import { useExpensesInRange } from '../hooks/useExpenses';
import { useGroups } from '../hooks/useGroups';
import { useIncomePockets } from '../hooks/useIncomePockets';
import { useIncomesInRange } from '../hooks/useIncomes';
import { useOrders } from '../hooks/useOrders';
import { usePaymentAccounts } from '../hooks/usePaymentAccounts';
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
  const { activePockets, balanceReport, pocketsById } = useIncomePockets();
  const { activeAccounts } = usePaymentAccounts();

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

  const orderSummary = useMemo(() => {
    const activeOrders = orders.filter((o) => o.status !== 'cancelled');
    let receivableMinor = 0;
    let pendingCount = 0;
    for (const order of activeOrders) {
      const orderBal = calculateOrderBalance(
        order,
        paymentsByOrder.get(order.id) ?? [],
      );
      receivableMinor += orderBal.balanceDueMinor;
      if (order.status !== 'delivered') {
        pendingCount += 1;
      }
    }
    return {
      activeCount: activeOrders.length,
      pendingCount,
      receivableMinor,
    };
  }, [orders, paymentsByOrder]);

  const totalPocketsBalanceMinor = useMemo(
    () =>
      activePockets.reduce(
        (sum, pocket) =>
          sum + (balanceReport.byPocketId.get(pocket.id)?.balanceMinor ?? 0),
        0,
      ),
    [activePockets, balanceReport],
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
      badge: 'OCR',
    },
    {
      id: 'dock-voice',
      label: 'Voz / Texto',
      icon: Mic,
      to: `/asistente${query}`,
    },
  ];

  const cloudStatusDot =
    cloud.status === 'error'
      ? 'bg-[#EF4444]'
      : cloud.status === 'offline'
        ? 'bg-[#F59E0B]'
        : 'bg-[#C4F82A]';

  const cloudStatusLabel = cloud.user
    ? cloud.status === 'syncing'
      ? 'Sincronizando…'
      : cloud.status === 'offline'
        ? 'Sin red'
        : cloud.status === 'error'
          ? 'Error nube'
          : 'Nube activa'
    : cloud.isConfigured
      ? 'Conectar Google'
      : 'Local-First';

  const budgetRemainingMinor = activeGroupBudget
    ? activeGroupBudget.budget.limitAmountMinor - activeGroupBudget.spentMinor
    : 0;

  return (
    <AppShell
      title={headerTitle}
      subtitle="Tus finanzas del mes · Personal & Emprendimiento"
      headerVariant="carbon"
      headerLeftSlot={
        <>
          <Link
            to="/perfil"
            aria-label="Ir a Perfil"
            className="inline-flex items-center justify-center h-10 w-10 rounded-full bg-[#C4F82A] text-[#111315] font-display font-bold text-sm shadow-2xs hover:bg-[#B5EA1E] transition-executive shrink-0"
          >
            {avatarInitial ? (
              <span>{avatarInitial}</span>
            ) : (
              <User className="h-4 w-4" aria-hidden="true" />
            )}
          </Link>

          {cloud.user ? (
            <button
              type="button"
              onClick={() => void cloud.syncNow()}
              aria-label="Sincronizar con la nube"
              className="inline-flex items-center gap-2 rounded-full bg-white/12 border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-executive cursor-pointer"
            >
              <span
                className={`h-2 w-2 rounded-full ${cloudStatusDot}`}
                aria-hidden="true"
              />
              <span>{cloudStatusLabel}</span>
            </button>
          ) : cloud.isConfigured ? (
            <Link
              to="/perfil"
              className="inline-flex items-center gap-2 rounded-full bg-white/12 border border-white/15 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition-executive"
            >
              <span
                className="h-2 w-2 rounded-full bg-[#C4F82A]"
                aria-hidden="true"
              />
              <span>{cloudStatusLabel}</span>
            </Link>
          ) : (
            <span className="inline-flex items-center gap-2 rounded-full bg-white/12 border border-white/15 px-3 py-1.5 text-xs font-medium text-white">
              <span
                className="h-2 w-2 rounded-full bg-[#C4F82A]"
                aria-hidden="true"
              />
              <span>{cloudStatusLabel}</span>
            </span>
          )}
        </>
      }
      rightSlot={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void togglePrivacyMode()}
            aria-label={privacyMode ? 'Mostrar montos' : 'Ocultar montos'}
            aria-pressed={privacyMode}
            className="inline-flex items-center justify-center h-10 w-10 rounded-full bg-white/12 hover:bg-white/20 text-white transition-executive cursor-pointer"
          >
            {privacyMode ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <Link
            to="/perfil"
            aria-label="Abrir gestión"
            className="inline-flex items-center justify-center h-10 w-10 rounded-full bg-white/12 hover:bg-white/20 text-white transition-executive"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Fila de 4 Acciones Circulares estilo Nubank */}
        <QuickActionDock variant="light" items={dockItems} />

        {/* Contexto de Filtro: Grupo + Mes */}
        <div className="space-y-2.5">
          <div
            className="flex gap-2 overflow-x-auto pb-0.5"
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

          <MonthNavigator ym={selectedYm} onChange={setSelectedYm} />
        </div>

        {/* Tarjeta 1: Balance del mes (patrón Cuenta principal) */}
        <Card className="space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#525866] truncate">
                Balance del mes · {selectedGroup?.name ?? 'Todos'} (
                {settings.baseCurrency})
              </p>
              <p
                className="mt-1 text-3xl sm:text-[34px] font-display font-bold font-mono-tabular text-[#111315] tracking-tight"
                aria-label={privacyMode ? 'Balance oculto' : undefined}
              >
                {formatBalanceMoney(
                  balance.balanceMinor,
                  settings.baseCurrency,
                  privacyMode,
                )}
              </p>
            </div>
            <span className="h-10 w-10 rounded-full bg-[#F4F5F7] text-[#111315] flex items-center justify-center shrink-0">
              <Wallet className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <button
            type="button"
            aria-expanded={showBreakdown}
            onClick={() => setShowBreakdown((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 rounded-2xl bg-[#F7F8FA] hover:bg-[#EFF1F5] border border-[#E6E8EC] px-3.5 py-3 text-xs text-[#111315] transition-executive cursor-pointer"
          >
            <span className="font-mono-tabular truncate">
              <span className="text-[#525866]">Ingresos </span>
              <strong className="text-[#16A34A]">
                {privacyMode
                  ? MASKED_MONEY
                  : formatMoney(balance.totalIncomeMinor, settings.baseCurrency)}
              </strong>
              <span className="text-[#525866]"> · Gastos </span>
              <strong className="text-[#111315]">
                {privacyMode
                  ? MASKED_MONEY
                  : formatMoney(balance.totalExpenseMinor, settings.baseCurrency)}
              </strong>
            </span>
            {showBreakdown ? (
              <ChevronUp
                className="h-4 w-4 shrink-0 text-[#525866]"
                aria-hidden="true"
              />
            ) : (
              <ChevronDown
                className="h-4 w-4 shrink-0 text-[#525866]"
                aria-hidden="true"
              />
            )}
          </button>

          {showBreakdown ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="rounded-2xl bg-[#F4F5F7] p-2.5">
                <span className="block text-[#525866]">Ingresos directos</span>
                <span className="font-mono-tabular font-semibold text-[#111315]">
                  {privacyMode
                    ? MASKED_MONEY
                    : formatMoney(balance.directIncomeMinor, settings.baseCurrency)}
                </span>
              </div>
              <div className="rounded-2xl bg-[#F4F5F7] p-2.5">
                <span className="block text-[#525866]">Cobros de pedidos</span>
                <span className="font-mono-tabular font-semibold text-[#16A34A]">
                  {privacyMode
                    ? MASKED_MONEY
                    : formatMoney(
                        balance.orderPaymentsIncomeMinor,
                        settings.baseCurrency,
                      )}
                </span>
              </div>
              <div className="rounded-2xl bg-[#F4F5F7] p-2.5">
                <span className="block text-[#525866]">Gastos del mes</span>
                <span className="font-mono-tabular font-semibold text-[#111315]">
                  {privacyMode
                    ? MASKED_MONEY
                    : formatMoney(balance.totalExpenseMinor, settings.baseCurrency)}
                </span>
              </div>
            </div>
          ) : null}

          <Link
            to={`/movimientos${query}`}
            className="flex items-center justify-between gap-2 rounded-2xl bg-[#F4F5F7] hover:bg-[#EBEEF2] px-3.5 py-2.5 text-xs transition-executive"
          >
            <span className="text-[#111315] font-medium">
              {balance.movementCount}{' '}
              {balance.movementCount === 1
                ? 'movimiento en el mes'
                : 'movimientos en el mes'}
            </span>
            <span className="font-semibold text-[#111315] inline-flex items-center gap-1 shrink-0">
              <span>Ver historial</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
        </Card>

        {/* Tarjeta 2: Presupuesto del mes (patrón Tarjeta de crédito con barra y 2 píldoras) */}
        {activeGroupBudget ? (
          <Card className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[#525866] truncate">
                  Presupuesto · {activeGroupBudget.budget.name}
                </p>
                <p className="mt-1 text-2xl sm:text-[28px] font-display font-bold font-mono-tabular text-[#111315] tracking-tight">
                  {privacyMode
                    ? MASKED_MONEY
                    : formatMoney(
                        activeGroupBudget.spentMinor,
                        settings.baseCurrency,
                      )}
                </p>
              </div>
              <span className="h-10 w-10 rounded-full bg-[#F4F5F7] text-[#111315] flex items-center justify-center shrink-0">
                <Target className="h-5 w-5" aria-hidden="true" />
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <p className="inline-flex items-center gap-1.5 text-[#525866]">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Corte día {settings.monthStartDay ?? 1}</span>
              </p>

              <p
                className={[
                  'font-mono-tabular font-semibold',
                  budgetRemainingMinor < 0 ? 'text-[#EF4444]' : 'text-[#111315]',
                ].join(' ')}
              >
                {privacyMode
                  ? MASKED_MONEY
                  : budgetRemainingMinor < 0
                    ? `Excedido en ${formatMoney(Math.abs(budgetRemainingMinor), settings.baseCurrency)}`
                    : `${formatMoney(budgetRemainingMinor, settings.baseCurrency)} disponible`}
              </p>

              <div className="h-2 w-full rounded-full bg-[#E6E8EC] overflow-hidden">
                <div
                  className={[
                    'h-full rounded-full transition-executive',
                    activeGroupBudget.status === 'exceeded'
                      ? 'bg-[#EF4444]'
                      : activeGroupBudget.status === 'warning'
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#141517]',
                  ].join(' ')}
                  style={{
                    width: `${Math.min(100, Math.max(0, activeGroupBudget.pctUsed))}%`,
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
              <Link
                to={`/gastos/nuevo${query}`}
                className="inline-flex items-center justify-center min-h-10 px-4 rounded-full bg-[#141517] text-white hover:bg-[#23262A] text-xs font-semibold transition-executive"
              >
                Registrar gasto
              </Link>
              <Link
                to="/perfil/presupuestos"
                className="inline-flex items-center justify-center min-h-10 px-4 rounded-full bg-[#F4F5F7] text-[#111315] hover:bg-[#E6E8EC] text-xs font-semibold transition-executive"
              >
                Ver presupuestos
              </Link>
            </div>
          </Card>
        ) : (
          <Card className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#525866]">
                Presupuestos del mes
              </p>
              <p className="text-sm font-display font-bold text-[#111315] mt-0.5">
                Define un tope de gasto
              </p>
              <p className="text-xs text-[#868C98] mt-0.5">
                Recibe alertas antes de excederte en este grupo.
              </p>
            </div>
            <Link
              to="/perfil/presupuestos"
              className="inline-flex items-center justify-center min-h-10 px-4 rounded-full bg-[#141517] text-white hover:bg-[#23262A] text-xs font-semibold transition-executive shrink-0"
            >
              Crear tope
            </Link>
          </Card>
        )}

        {/* Tarjeta 3: Pedidos y Cartera (patrón Préstamo · Estás al día) */}
        <Link to={`/pedidos${query}`} className="block">
          <Card interactive className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#525866]">
                Pedidos y Cartera
              </p>
              <p className="mt-1 text-lg font-display font-bold font-mono-tabular text-[#111315]">
                {orderSummary.receivableMinor === 0
                  ? 'Estás al día'
                  : privacyMode
                    ? MASKED_MONEY
                    : formatMoney(
                        orderSummary.receivableMinor,
                        settings.baseCurrency,
                      )}
              </p>
              <p className="mt-0.5 text-xs text-[#525866]">
                {orderSummary.receivableMinor === 0
                  ? orderSummary.activeCount === 0
                    ? 'Sin cobros pendientes · Registra o sincroniza pedidos'
                    : `${orderSummary.pendingCount} en curso · Sin saldo por cobrar`
                  : `${orderSummary.pendingCount} pedidos activos · Ver cartera por cobrar`}
              </p>
            </div>
            <span
              className={[
                'h-10 w-10 rounded-full flex items-center justify-center shrink-0',
                orderSummary.receivableMinor === 0
                  ? 'bg-[#ECFDF3] text-[#16A34A]'
                  : 'bg-[#FEF3C7] text-[#D97706]',
              ].join(' ')}
            >
              {orderSummary.receivableMinor === 0 ? (
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ClipboardList className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
          </Card>
        </Link>

        {/* Sección 4: Haz más con tus finanzas (Grilla Bento 2x2 estilo Nu) */}
        <section aria-label="Haz más con tus finanzas" className="space-y-2.5">
          <h3 className="text-sm font-display font-semibold text-[#525866] px-1">
            Haz más con tus finanzas
          </h3>

          <div className="grid grid-cols-2 gap-3">
            {/* Tile 1: Bolsas de ingreso */}
            <Link
              to="/perfil/bolsas"
              className="rounded-[24px] bg-white border border-[#E6E8EC]/75 p-4 shadow-[0_2px_12px_rgba(17,19,21,0.04)] hover:border-[#D0D4DC] transition-executive flex flex-col justify-between min-h-[158px]"
            >
              <div>
                <p className="text-xs font-medium text-[#868C98]">
                  Bolsas de ingreso
                </p>
                <p className="mt-1 text-base font-display font-bold text-[#111315]">
                  {activePockets.length}{' '}
                  {activePockets.length === 1 ? 'Bolsa' : 'Bolsas'}
                </p>
                <p className="text-xs font-mono-tabular text-[#525866] mt-0.5 truncate">
                  {privacyMode
                    ? MASKED_MONEY
                    : formatMoney(totalPocketsBalanceMinor, settings.baseCurrency)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 pt-3">
                {activePockets.slice(0, 3).map((pocket) => (
                  <span
                    key={pocket.id}
                    className="h-6 flex-1 rounded-xl border border-[#E6E8EC] bg-[#F4F5F7] flex items-center justify-center px-1.5"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: pocket.color }}
                      aria-hidden="true"
                    />
                  </span>
                ))}
              </div>
            </Link>

            {/* Tile 2: Medios de pago (Mini tarjeta Carbon & Lime) */}
            <Link
              to="/perfil/medios-pago"
              className="rounded-[24px] bg-white border border-[#E6E8EC]/75 p-4 shadow-[0_2px_12px_rgba(17,19,21,0.04)] hover:border-[#D0D4DC] transition-executive flex flex-col justify-between min-h-[158px]"
            >
              <p className="text-xs font-medium text-[#868C98]">
                Mis medios de pago
              </p>
              <div className="mt-3 rounded-2xl bg-[#141517] p-3 text-white space-y-2.5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="h-3.5 w-5 rounded bg-[#C4F82A]" aria-hidden="true" />
                  <span className="text-[10px] font-display font-bold tracking-wider text-white/70">
                    CF
                  </span>
                </div>
                <p className="text-xs font-semibold text-white">
                  {activeAccounts.length}{' '}
                  {activeAccounts.length === 1 ? 'medio' : 'medios'}
                </p>
              </div>
            </Link>

            {/* Tile 3: Tableros y P&L */}
            <Link
              to={`/tableros${query}`}
              className="rounded-[24px] bg-white border border-[#E6E8EC]/75 p-4 shadow-[0_2px_12px_rgba(17,19,21,0.04)] hover:border-[#D0D4DC] transition-executive flex flex-col justify-between min-h-[146px]"
            >
              <div>
                <p className="text-xs font-medium text-[#868C98]">Analítica</p>
                <p className="mt-1 text-base font-display font-bold text-[#111315]">
                  Tableros
                </p>
                <p className="text-xs text-[#525866] mt-0.5">
                  Gastos, ingresos y P&amp;L
                </p>
              </div>
              <div
                className="flex items-end gap-1.5 h-8 pt-3"
                aria-hidden="true"
              >
                <span className="w-3 h-3 rounded-t bg-[#E6E8EC]" />
                <span className="w-3 h-5 rounded-t bg-[#E6E8EC]" />
                <span className="w-3 h-4 rounded-t bg-[#E6E8EC]" />
                <span className="w-3 h-6 rounded-t bg-[#E6E8EC]" />
                <span className="w-3 h-7 rounded-t bg-[#C4F82A]" />
              </div>
            </Link>

            {/* Tile 4: Calendario y Lista */}
            <Link
              to={`/movimientos${query}`}
              className="rounded-[24px] bg-white border border-[#E6E8EC]/75 p-4 shadow-[0_2px_12px_rgba(17,19,21,0.04)] hover:border-[#D0D4DC] transition-executive flex flex-col justify-between min-h-[146px]"
            >
              <div>
                <p className="text-xs font-medium text-[#868C98]">Movimientos</p>
                <p className="mt-1 text-base font-display font-bold text-[#111315]">
                  Calendario
                </p>
                <p className="text-xs text-[#525866] mt-0.5">
                  {balance.movementCount} este mes
                </p>
              </div>
              <div className="grid grid-cols-7 gap-1 pt-3" aria-hidden="true">
                {Array.from({ length: 7 }, (_, i) => (
                  <span
                    key={i}
                    className={[
                      'h-2.5 rounded-full',
                      i === 4
                        ? 'bg-[#C4F82A]'
                        : i === 2
                          ? 'bg-[#141517]'
                          : 'bg-[#E6E8EC]',
                    ].join(' ')}
                  />
                ))}
              </div>
            </Link>
          </div>
        </section>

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
              <h3 className="text-sm font-display font-semibold text-[#525866]">
                Últimos movimientos
              </h3>
              <Link
                to={`/movimientos${query}`}
                className="text-xs font-semibold text-[#111315] underline decoration-[#C4F82A] decoration-2 underline-offset-2 hover:opacity-80"
              >
                Ver todos →
              </Link>
            </div>
            <Card className="p-0 overflow-hidden divide-y divide-[#F0F2F5]">
              {recentItems.map((item) =>
                item.kind === 'expense' ? (
                  <ExpenseRow
                    key={item.id}
                    variant="flat"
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
                    variant="flat"
                    income={item.income}
                    groupsById={groupsById}
                    pocketsById={pocketsById}
                    queryString={query}
                    showDate
                    hideAmount={privacyMode}
                  />
                ),
              )}
            </Card>
          </section>
        )}

        {/* Sección Por descubrir + Botones gemelos al pie */}
        <section aria-label="Por descubrir" className="space-y-2.5 pt-1">
          <h3 className="text-sm font-display font-semibold text-[#525866] px-1">
            Por descubrir
          </h3>

          <Card className="p-0 overflow-hidden divide-y divide-[#F0F2F5]">
            <Link
              to={`/importar-pdf${query}`}
              className="flex items-center justify-between gap-3 px-4 min-h-14 hover:bg-[#F7F8FA] transition-executive"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-full bg-[#F4F5F7] text-[#111315] flex items-center justify-center shrink-0">
                  <FileText className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-[#111315] truncate">
                  Importar extracto o factura PDF
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#868C98] shrink-0" aria-hidden="true" />
            </Link>

            <Link
              to="/perfil/recurrentes"
              className="flex items-center justify-between gap-3 px-4 min-h-14 hover:bg-[#F7F8FA] transition-executive"
            >
              <span className="flex items-center gap-3 min-w-0">
                <span className="h-9 w-9 rounded-full bg-[#F4F5F7] text-[#111315] flex items-center justify-center shrink-0">
                  <Repeat className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-[#111315] truncate">
                  Gastos e ingresos recurrentes
                </span>
              </span>
              <ChevronRight className="h-4 w-4 text-[#868C98] shrink-0" aria-hidden="true" />
            </Link>
          </Card>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <Link
              to="/perfil/categorias"
              className="inline-flex items-center justify-center gap-2 min-h-12 rounded-full bg-white border border-[#E6E8EC]/80 shadow-[0_2px_10px_rgba(17,19,21,0.04)] text-xs font-semibold text-[#111315] hover:bg-[#F7F8FA] transition-executive"
            >
              <Tag className="h-4 w-4" aria-hidden="true" />
              <span>Categorías</span>
            </Link>
            <Link
              to="/perfil/datos"
              className="inline-flex items-center justify-center gap-2 min-h-12 rounded-full bg-white border border-[#E6E8EC]/80 shadow-[0_2px_10px_rgba(17,19,21,0.04)] text-xs font-semibold text-[#111315] hover:bg-[#F7F8FA] transition-executive"
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              <span>Perfil y datos</span>
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
