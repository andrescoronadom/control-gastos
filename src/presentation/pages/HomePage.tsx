import { useMemo, useState } from 'react';
import {
  BarChart3,
  Camera,
  CheckCircle2,
  ClipboardPlus,
  PenLine,
  Repeat,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCloudSync } from '../../app/cloud-sync-context';
import { useDatabase } from '../../app/database-context';
import { confirmRecurringExpense } from '../../application/management/recurring-service';
import {
  amountForGroup,
  filterExpensesByGroup,
  summarizeByGroupKind,
} from '../../domain/services/expense-summary';
import {
  formatMoney,
  formatSignedMoney,
} from '../../domain/services/money';
import { resolvePeriodRange } from '../../domain/services/period';
import { RECURRING_FREQUENCY_LABELS } from '../../domain/services/recurring-schedule';
import { ExpenseRow } from '../components/expenses/ExpenseRow';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card, HeroCard } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useCategories } from '../hooks/useCategories';
import { useDashboardData } from '../hooks/useDashboardData';
import { useExpensesInRange, useRecentExpenses } from '../hooks/useExpenses';
import { useGroups } from '../hooks/useGroups';
import { useRecurringTemplates } from '../hooks/useRecurringTemplates';
import { useSettings } from '../hooks/useSettings';
import { useFilterStore } from '../state/filter-store';

export function HomePage() {
  const { repos } = useDatabase();
  const cloud = useCloudSync();
  const { groupId, setGroupId, buildQueryString } = useFilterStore();
  const { settings } = useSettings();
  const { allGroups, activeGroups } = useGroups();
  const { allCategories } = useCategories();
  const { dueTemplates } = useRecurringTemplates();

  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [recurringFeedback, setRecurringFeedback] = useState<string | null>(
    null,
  );

  const monthRange = useMemo(() => resolvePeriodRange('month'), []);
  const { expenses: monthExpenses } = useExpensesInRange(
    monthRange.start,
    monthRange.end,
  );
  const { expenses: recentExpenses } = useRecentExpenses(5, groupId);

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

  const businessGroupIds = useMemo(
    () => allGroups.filter((g) => g.groupKind === 'business').map((g) => g.id),
    [allGroups],
  );

  const { pnl: businessPnl, budgetEvaluations } = useDashboardData({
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
            (ev) => ev.budget.targetType === 'group' && ev.budget.targetId === groupId,
          )
        : budgetEvaluations[0],
    [budgetEvaluations, groupId],
  );

  const query = buildQueryString();

  async function handleConfirmDue(templateId: string, title: string) {
    setConfirmingId(templateId);
    setRecurringFeedback(null);
    try {
      await confirmRecurringExpense(repos, templateId);
      setRecurringFeedback(`"${title}" registrado en tus movimientos.`);
    } finally {
      setConfirmingId(null);
    }
  }

  const quickGroups = [
    { id: 'all', label: 'Todos' },
    ...activeGroups.map((g) => ({ id: g.id, label: g.name })),
  ];

  return (
    <AppShell
      title="Inicio"
      subtitle="Operación diaria · Personal & Emprendimiento"
      rightSlot={
        cloud.user ? (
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
          <Link to="/gestion">
            <StatusBadge tone="info" label="Conectar Google" />
          </Link>
        ) : (
          <StatusBadge tone="success" label="Local-First" />
        )
      }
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

          {businessPnl ? (
            <div className="rounded-2xl bg-white/10 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
              <div className="min-w-0">
                <span className="text-emerald-100/80 block">
                  Pulso emprendimiento (caja del mes)
                </span>
                <span className="font-mono-tabular text-emerald-50">
                  Cobrado{' '}
                  {formatMoney(
                    businessPnl.summary.collectedRevenueMinor,
                    settings.baseCurrency,
                  )}{' '}
                  · Neto{' '}
                  <strong
                    className={
                      businessPnl.summary.cashNetProfitMinor >= 0
                        ? 'text-emerald-200'
                        : 'text-amber-200'
                    }
                  >
                    {formatSignedMoney(
                      businessPnl.summary.cashNetProfitMinor,
                      settings.baseCurrency,
                    )}
                  </strong>
                </span>
              </div>
              <Link
                to="/tableros"
                className="shrink-0 font-semibold text-white underline underline-offset-2"
              >
                Ver P&amp;L
              </Link>
            </div>
          ) : null}

          {activeGroupBudget ? (
            <div className="rounded-2xl bg-white/10 px-3 py-2 space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-emerald-100/90 truncate">
                  Presupuesto: {activeGroupBudget.budget.name}
                </span>
                <span className="font-mono-tabular font-semibold text-white shrink-0">
                  {activeGroupBudget.pctUsed.toFixed(0)}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                <div
                  className={[
                    'h-full rounded-full',
                    activeGroupBudget.status === 'exceeded'
                      ? 'bg-red-400'
                      : activeGroupBudget.status === 'warning'
                        ? 'bg-amber-300'
                        : 'bg-emerald-300',
                  ].join(' ')}
                  style={{
                    width: `${Math.min(100, Math.max(0, activeGroupBudget.pctUsed))}%`,
                  }}
                />
              </div>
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

        {/* Gastos recurrentes por confirmar en 1 toque (RF-11) */}
        {recurringFeedback ? (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-[#059669]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{recurringFeedback}</span>
          </div>
        ) : null}

        {dueTemplates.length > 0 ? (
          <Card className="space-y-3 border-amber-200/80 bg-amber-50/40">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Repeat
                  className="h-4 w-4 text-[#D97706]"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Gastos fijos por confirmar ({dueTemplates.length})
                </h3>
              </div>
              <Link
                to="/gestion"
                className="text-xs font-semibold text-[#0E6F55] hover:underline"
              >
                Gestionar →
              </Link>
            </div>

            <div className="space-y-2">
              {dueTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-white border border-slate-200/90 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {tpl.title}
                    </p>
                    <p className="text-xs text-[#64748B] font-mono-tabular">
                      {formatMoney(tpl.amountMinor, tpl.currency)} ·{' '}
                      {RECURRING_FREQUENCY_LABELS[tpl.frequency]} · Vence{' '}
                      {tpl.nextDueOn}
                    </p>
                  </div>
                  <Button
                    variant="primary"
                    size="md"
                    disabled={confirmingId === tpl.id}
                    onClick={() => void handleConfirmDue(tpl.id, tpl.title)}
                  >
                    {confirmingId === tpl.id ? 'Guardando…' : 'Confirmar'}
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        ) : null}

        {/* Últimos movimientos o estado vacío */}
        {recentExpenses.length === 0 ? (
          <Card className="text-center py-8 space-y-3">
            <p className="text-sm font-semibold text-[#0F172A]">
              {selectedGroup
                ? `Aún no hay movimientos en ${selectedGroup.name}`
                : 'Aún no hay movimientos registrados este mes'}
            </p>
            <p className="text-xs text-[#64748B] max-w-sm mx-auto">
              {selectedGroup
                ? 'Registra un gasto en este grupo o cambia el filtro para ver tus demás movimientos.'
                : 'Toma una foto a tu primera factura o registra un gasto manual para ver el pulso de tus finanzas en tiempo real.'}
            </p>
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
