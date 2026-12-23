import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useDatabase } from '../../app/database-context';
import {
  computeExpenseAnalytics,
  type ExpenseAnalytics,
} from '../../domain/services/analytics-calculator';
import {
  evaluateBudget,
  type BudgetEvaluation,
} from '../../domain/services/budget-evaluator';
import { todayYmd } from '../../domain/services/period';
import {
  computePnlReport,
  type PnlReport,
} from '../../domain/services/pnl-calculator';
import {
  computePocketAnalytics,
  type PocketAnalyticsReport,
} from '../../domain/services/pocket-analytics';
import { DEFAULT_SETTINGS } from '../../infrastructure/persistence/seeds';

export interface DashboardDataOptions {
  analyticsStart: string;
  analyticsEnd: string;
  analyticsGroupId: string;
  pocketId?: string;
  pnlStart: string;
  pnlEnd: string;
  pnlIncludedGroupIds?: ReadonlyArray<string>;
  pnlExtraEventGroupIds?: ReadonlyArray<string>;
  pnlIncludePersonal?: boolean;
}

export function useDashboardData(options: DashboardDataOptions) {
  const { db } = useDatabase();

  const raw = useLiveQuery(async () => {
    const [groups, categories, incomePockets, budgets, settingsRow] =
      await Promise.all([
        db.groups.toArray(),
        db.categories.toArray(),
        db.incomePockets.toArray(),
        db.budgets.toArray(),
        db.settings.get('singleton'),
      ]);

    const activeBudgets = budgets.filter((b) => b.isActive);
    const rangeStart =
      options.analyticsStart <= options.pnlStart
        ? options.analyticsStart
        : options.pnlStart;
    const rangeEnd =
      options.analyticsEnd >= options.pnlEnd
        ? options.analyticsEnd
        : options.pnlEnd;

    // Solo acotamos gastos/ingresos por rango si no hay presupuestos activos que puedan
    // abarcar otros meses; allocations se sigue leyendo completo para preservar el cálculo de P&L y presupuestos.
    const expensesPromise =
      activeBudgets.length === 0
        ? db.expenses
            .where('occurredOn')
            .between(rangeStart, rangeEnd, true, true)
            .toArray()
        : db.expenses.toArray();

    const [expenses, allocations, incomes, orders, payments] =
      await Promise.all([
        expensesPromise,
        db.allocations.toArray(),
        db.incomes.toArray(),
        db.orders.toArray(),
        db.orderPayments.toArray(),
      ]);

    groups.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    categories.sort((a, b) => a.sortOrder - b.sortOrder);
    incomePockets.sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.name.localeCompare(b.name, 'es');
    });
    budgets.sort((a, b) => a.name.localeCompare(b.name, 'es'));

    return {
      expenses,
      allocations,
      incomes,
      incomePockets,
      orders,
      payments,
      groups,
      categories,
      budgets,
      settings: settingsRow ?? DEFAULT_SETTINGS,
    };
  }, [
    db,
    options.analyticsStart,
    options.analyticsEnd,
    options.pnlStart,
    options.pnlEnd,
  ]);

  const analytics = useMemo<ExpenseAnalytics | null>(() => {
    if (!raw) return null;
    return computeExpenseAnalytics({
      expenses: raw.expenses,
      allocations: raw.allocations,
      groups: raw.groups,
      categories: raw.categories,
      start: options.analyticsStart,
      end: options.analyticsEnd,
      groupId: options.analyticsGroupId,
    });
  }, [
    raw,
    options.analyticsStart,
    options.analyticsEnd,
    options.analyticsGroupId,
  ]);

  const resolvedPnlGroupIds = useMemo(() => {
    if (!raw) return [];
    if (options.pnlIncludedGroupIds) {
      return [...options.pnlIncludedGroupIds];
    }

    const ids = new Set<string>();
    for (const g of raw.groups) {
      if (g.groupKind === 'business') {
        ids.add(g.id);
      } else if (options.pnlIncludePersonal && g.groupKind === 'personal') {
        ids.add(g.id);
      }
    }
    for (const evId of options.pnlExtraEventGroupIds ?? []) {
      ids.add(evId);
    }
    return Array.from(ids);
  }, [
    raw,
    options.pnlIncludedGroupIds,
    options.pnlExtraEventGroupIds,
    options.pnlIncludePersonal,
  ]);

  const pnl = useMemo<PnlReport | null>(() => {
    if (!raw) return null;
    return computePnlReport({
      orders: raw.orders,
      payments: raw.payments,
      expenses: raw.expenses,
      allocations: raw.allocations,
      categories: raw.categories,
      includedGroupIds: resolvedPnlGroupIds,
      start: options.pnlStart,
      end: options.pnlEnd,
    });
  }, [raw, resolvedPnlGroupIds, options.pnlStart, options.pnlEnd]);

  const budgetEvaluations = useMemo<BudgetEvaluation[]>(() => {
    if (!raw) return [];
    const today = todayYmd();
    return raw.budgets
      .filter((b) => b.isActive)
      .map((budget) =>
        evaluateBudget(budget, raw.expenses, raw.allocations, today),
      );
  }, [raw]);

  const pocketAnalytics = useMemo<PocketAnalyticsReport | null>(() => {
    if (!raw) return null;
    return computePocketAnalytics({
      pockets: raw.incomePockets,
      incomes: raw.incomes,
      expenses: raw.expenses,
      categories: raw.categories,
      start: options.analyticsStart,
      end: options.analyticsEnd,
      pocketId: options.pocketId ?? 'all',
    });
  }, [
    raw,
    options.analyticsStart,
    options.analyticsEnd,
    options.pocketId,
  ]);

  return {
    isLoading: raw === undefined,
    groups: raw?.groups ?? [],
    categories: raw?.categories ?? [],
    pockets: raw?.incomePockets ?? [],
    settings: raw?.settings ?? DEFAULT_SETTINGS,
    analytics,
    pnl,
    pocketAnalytics,
    budgetEvaluations,
  };
}
