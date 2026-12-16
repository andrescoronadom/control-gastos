import type { Budget } from '../models/budget';
import type { Category } from '../models/category';
import type { CurrencyCode } from '../models/common';
import type { Expense, ExpenseAllocation } from '../models/expense';
import { computeExpenseAnalytics } from './analytics-calculator';
import { evaluateBudget } from './budget-evaluator';
import { amountForGroup, filterExpensesByGroup } from './expense-summary';
import { formatMoney, formatSignedMoney } from './money';
import { resolvePeriodRange, todayYmd } from './period';

export type QuickInsightQueryId =
  | 'month_total'
  | 'year_total'
  | 'top_categories'
  | 'vs_last_month'
  | 'largest_expenses'
  | 'budgets';

export interface QuickInsightLine {
  label: string;
  value: string;
  hint?: string;
}

export interface QuickInsightResult {
  queryId: QuickInsightQueryId;
  title: string;
  headline: string;
  summary: string;
  lines: QuickInsightLine[];
}

export interface FrequentEntrySuggestion {
  key: string;
  label: string;
  phrase: string;
  merchant: string;
  amountMinor: number;
  count: number;
}

export function computeQuickInsight(
  queryId: QuickInsightQueryId,
  params: {
    expenses: ReadonlyArray<Expense>;
    allocations: ReadonlyArray<ExpenseAllocation>;
    categories: ReadonlyArray<Category>;
    budgets: ReadonlyArray<Budget>;
    groupId?: string;
    currency?: CurrencyCode;
    today?: string;
  },
): QuickInsightResult {
  const {
    expenses,
    allocations,
    categories,
    budgets,
    groupId = 'all',
    currency = 'COP',
    today = todayYmd(),
  } = params;

  switch (queryId) {
    case 'month_total': {
      const { start, end } = resolvePeriodRange('month', today);
      const analytics = computeExpenseAnalytics({
        expenses,
        allocations,
        groups: [],
        categories,
        start,
        end,
        groupId,
      });
      return {
        queryId,
        title: 'Gastos del mes',
        headline: formatMoney(analytics.totalMinor, currency),
        summary: `${analytics.expenseCount} ${
          analytics.expenseCount === 1 ? 'gasto registrado' : 'gastos registrados'
        } entre ${start} y ${end}.`,
        lines: analytics.byCategory.slice(0, 3).map((cat) => ({
          label: cat.name,
          value: formatMoney(cat.amountMinor, currency),
          hint: `${cat.pct.toFixed(0)}% del mes`,
        })),
      };
    }

    case 'year_total': {
      const { start, end } = resolvePeriodRange('year', today);
      const analytics = computeExpenseAnalytics({
        expenses,
        allocations,
        groups: [],
        categories,
        start,
        end,
        groupId,
      });
      return {
        queryId,
        title: 'Este año',
        headline: formatMoney(analytics.totalMinor, currency),
        summary: `${analytics.expenseCount} gastos acumulados en ${today.slice(0, 4)}.`,
        lines: analytics.byCategory.slice(0, 4).map((cat) => ({
          label: cat.name,
          value: formatMoney(cat.amountMinor, currency),
          hint: `${cat.pct.toFixed(0)}%`,
        })),
      };
    }

    case 'top_categories': {
      const { start, end } = resolvePeriodRange('month', today);
      const analytics = computeExpenseAnalytics({
        expenses,
        allocations,
        groups: [],
        categories,
        start,
        end,
        groupId,
      });
      const leader = analytics.byCategory[0];
      return {
        queryId,
        title: 'En qué gasté más',
        headline: leader
          ? `${leader.name} (${formatMoney(leader.amountMinor, currency)})`
          : 'Sin gastos este mes',
        summary: leader
          ? `Representa el ${leader.pct.toFixed(0)}% de tus egresos del mes.`
          : 'Registra un gasto para ver la distribución por categoría.',
        lines: analytics.byCategory.slice(0, 5).map((cat) => ({
          label: cat.name,
          value: formatMoney(cat.amountMinor, currency),
          hint: `${cat.pct.toFixed(0)}%`,
        })),
      };
    }

    case 'vs_last_month': {
      const curr = resolvePeriodRange('month', today);
      const prev = resolvePeriodRange('prev_month', today);
      const currTotal = computeExpenseAnalytics({
        expenses,
        allocations,
        groups: [],
        categories,
        start: curr.start,
        end: curr.end,
        groupId,
      }).totalMinor;
      const prevTotal = computeExpenseAnalytics({
        expenses,
        allocations,
        groups: [],
        categories,
        start: prev.start,
        end: prev.end,
        groupId,
      }).totalMinor;

      const diff = currTotal - prevTotal;
      const diffPct =
        prevTotal > 0 ? Math.round((diff / prevTotal) * 100) : null;

      return {
        queryId,
        title: 'Vs. mes pasado',
        headline: formatSignedMoney(diff, currency),
        summary:
          diffPct !== null
            ? `${diff >= 0 ? '+' : ''}${diffPct}% respecto al mes anterior.`
            : 'Sin gastos en el mes anterior para calcular variación porcentual.',
        lines: [
          { label: 'Mes actual', value: formatMoney(currTotal, currency) },
          { label: 'Mes anterior', value: formatMoney(prevTotal, currency) },
        ],
      };
    }

    case 'largest_expenses': {
      const { start, end } = resolvePeriodRange('month', today);
      const rangeExpenses = expenses.filter(
        (exp) => exp.occurredOn >= start && exp.occurredOn <= end,
      );
      const scoped = filterExpensesByGroup(rangeExpenses, groupId)
        .map((exp) => ({
          exp,
          amountMinor: amountForGroup(exp, groupId),
        }))
        .sort((a, b) => b.amountMinor - a.amountMinor)
        .slice(0, 5);

      const top = scoped[0];
      return {
        queryId,
        title: 'Más grandes del mes',
        headline: top
          ? `${top.exp.merchant} · ${formatMoney(top.amountMinor, currency)}`
          : 'Sin gastos este mes',
        summary:
          scoped.length > 0
            ? `Top ${scoped.length} gastos de mayor monto del mes actual.`
            : 'Todavía no hay gastos registrados este mes.',
        lines: scoped.map((item) => ({
          label: item.exp.merchant,
          value: formatMoney(item.amountMinor, currency),
          hint: item.exp.occurredOn,
        })),
      };
    }

    case 'budgets': {
      const activeBudgets = budgets.filter((b) => b.isActive);
      const evals = activeBudgets.map((b) =>
        evaluateBudget(b, expenses, allocations, today),
      );
      const exceededCount = evals.filter((e) => e.status === 'exceeded').length;
      return {
        queryId,
        title: 'Presupuestos activos',
        headline:
          evals.length > 0
            ? `${evals.length} ${evals.length === 1 ? 'presupuesto' : 'presupuestos'}`
            : 'Sin presupuestos',
        summary:
          evals.length === 0
            ? 'Crea un presupuesto desde Tableros o Perfil para controlar topes.'
            : exceededCount > 0
              ? `${exceededCount} presupuesto(s) excedido(s).`
              : 'Todos los presupuestos dentro del rango saludable o en alerta.',
        lines: evals.map((ev) => ({
          label: ev.budget.name,
          value: `${ev.pctUsed.toFixed(0)}%`,
          hint: `${formatMoney(ev.spentMinor, currency)} / ${formatMoney(
            ev.budget.limitAmountMinor,
            currency,
          )}`,
        })),
      };
    }
  }
}

const DEFAULT_FREQUENT_EXAMPLES: FrequentEntrySuggestion[] = [
  {
    key: 'ex-cafe',
    label: `Café · ${formatMoney(3500, 'COP')}`,
    phrase: 'café 3500',
    merchant: 'Café',
    amountMinor: 3500,
    count: 0,
  },
  {
    key: 'ex-uber',
    label: `Uber · ${formatMoney(15000, 'COP')}`,
    phrase: 'uber 15000',
    merchant: 'Uber',
    amountMinor: 15000,
    count: 0,
  },
  {
    key: 'ex-cuotas',
    label: `Tv (12 cuotas) · ${formatMoney(600000, 'COP')}`,
    phrase: 'tv 600.000 en 12 cuotas',
    merchant: 'Tv',
    amountMinor: 600000,
    count: 0,
  },
];

/**
 * Obtiene las frases de registro rápido más frecuentes del historial del usuario.
 */
export function computeFrequentEntries(
  expenses: ReadonlyArray<Expense>,
  limit = 4,
  currency: CurrencyCode = 'COP',
): FrequentEntrySuggestion[] {
  if (expenses.length === 0) {
    return DEFAULT_FREQUENT_EXAMPLES.slice(0, limit).map((item) => ({
      ...item,
      label:
        item.key === 'ex-cuotas'
          ? `Tv (12 cuotas) · ${formatMoney(item.amountMinor, currency)}`
          : `${item.merchant} · ${formatMoney(item.amountMinor, currency)}`,
    }));
  }

  const counts = new Map<
    string,
    { merchant: string; amountMinor: number; count: number; lastDate: string }
  >();

  for (const exp of expenses) {
    const key = `${exp.merchant.trim().toLowerCase()}::${exp.baseAmountMinor}`;
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
      if (exp.occurredOn > existing.lastDate) {
        existing.lastDate = exp.occurredOn;
      }
    } else {
      counts.set(key, {
        merchant: exp.merchant.trim(),
        amountMinor: exp.baseAmountMinor,
        count: 1,
        lastDate: exp.occurredOn,
      });
    }
  }

  return Array.from(counts.entries())
    .sort((a, b) => {
      if (b[1].count !== a[1].count) return b[1].count - a[1].count;
      return b[1].lastDate.localeCompare(a[1].lastDate);
    })
    .slice(0, limit)
    .map(([key, item]) => ({
      key,
      label: `${item.merchant} · ${formatMoney(item.amountMinor, currency)}`,
      phrase: `${item.merchant} ${item.amountMinor}`,
      merchant: item.merchant,
      amountMinor: item.amountMinor,
      count: item.count,
    }));
}
