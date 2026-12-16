import type { Category } from '../models/category';
import type { Expense } from '../models/expense';
import type { Income } from '../models/income';
import type { IncomePocket } from '../models/income-pocket';
import { addDaysYmd } from './period';

export type PocketHealthStatus = 'healthy' | 'warning' | 'deficit' | 'idle';

export interface PocketCategoryUsage {
  categoryId: string;
  name: string;
  color: string;
  icon: string;
  amountMinor: number;
  pct: number;
}

export interface PocketAnalyticsRow {
  pocket: IncomePocket;
  periodIncomesMinor: number;
  periodExpensesMinor: number;
  periodNetMinor: number;
  cumulativeIncomesMinor: number;
  cumulativeExpensesMinor: number;
  cumulativeBalanceMinor: number;
  consumptionRatePct: number | null;
  retentionRatePct: number | null;
  incomeSharePct: number;
  expenseSharePct: number;
  incomeCount: number;
  expenseCount: number;
  avgExpenseMinor: number;
  healthStatus: PocketHealthStatus;
  topCategories: PocketCategoryUsage[];
}

export interface PocketTimelinePoint {
  key: string;
  label: string;
  incomesMinor: number;
  expensesMinor: number;
  netMinor: number;
}

export interface PocketAnalyticsReport {
  periodStart: string;
  periodEnd: string;
  selectedPocketId: string;
  rows: PocketAnalyticsRow[];
  scopedRows: PocketAnalyticsRow[];
  totalCumulativeBalanceMinor: number;
  totalPeriodIncomesMinor: number;
  totalPeriodExpensesMinor: number;
  totalPeriodNetMinor: number;
  overallConsumptionRatePct: number | null;
  overallRetentionRatePct: number | null;
  totalPeriodExpenseCount: number;
  totalPeriodIncomeCount: number;
  averageExpenseMinor: number;
  unassignedPeriodIncomesMinor: number;
  unassignedPeriodExpensesMinor: number;
  granularity: 'day' | 'month';
  byPeriod: PocketTimelinePoint[];
}

const MONTH_SHORT_ES = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

function diffCalendarDays(start: string, end: string): number {
  const s = Date.parse(`${start}T00:00:00Z`);
  const e = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) {
    return 1;
  }
  return Math.floor((e - s) / 86_400_000) + 1;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDayLabel(ymd: string): string {
  const parts = ymd.split('-');
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  return `${day} ${MONTH_SHORT_ES[monthIdx] ?? parts[1]}`;
}

function formatMonthLabel(ym: string): string {
  const [year, month] = ym.split('-');
  const monthIdx = Number(month) - 1;
  return `${MONTH_SHORT_ES[monthIdx] ?? month} ${year.slice(2)}`;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Calcula indicadores estadísticos, tasas de consumo/retención, salud,
 * desglose por categoría y serie temporal de las bolsas de ingreso.
 */
export function computePocketAnalytics(params: {
  pockets: ReadonlyArray<IncomePocket>;
  incomes: ReadonlyArray<Income>;
  expenses: ReadonlyArray<Expense>;
  categories: ReadonlyArray<Category>;
  start: string;
  end: string;
  pocketId?: string;
}): PocketAnalyticsReport {
  const {
    pockets,
    incomes,
    expenses,
    categories,
    start,
    end,
    pocketId = 'all',
  } = params;

  const categoriesById = new Map(categories.map((c) => [c.id, c]));
  const pocketsById = new Map(pockets.map((p) => [p.id, p]));

  interface MutableStats {
    periodIncomesMinor: number;
    periodExpensesMinor: number;
    cumulativeIncomesMinor: number;
    cumulativeExpensesMinor: number;
    incomeCount: number;
    expenseCount: number;
    categoryTotals: Map<string, number>;
    hasPeriodActivity: boolean;
  }

  const statsById = new Map<string, MutableStats>();
  for (const pocket of pockets) {
    statsById.set(pocket.id, {
      periodIncomesMinor: 0,
      periodExpensesMinor: 0,
      cumulativeIncomesMinor: 0,
      cumulativeExpensesMinor: 0,
      incomeCount: 0,
      expenseCount: 0,
      categoryTotals: new Map<string, number>(),
      hasPeriodActivity: false,
    });
  }

  const days = diffCalendarDays(start, end);
  const granularity: 'day' | 'month' = days > 60 ? 'month' : 'day';
  const periodIncomeByBucket = new Map<string, number>();
  const periodExpenseByBucket = new Map<string, number>();

  let unassignedPeriodIncomesMinor = 0;
  for (const inc of incomes) {
    const inPeriod = inc.occurredOn >= start && inc.occurredOn <= end;
    const stats = inc.incomePocketId ? statsById.get(inc.incomePocketId) : undefined;
    if (stats) {
      stats.cumulativeIncomesMinor += inc.baseAmountMinor;
      if (inPeriod) {
        stats.periodIncomesMinor += inc.baseAmountMinor;
        stats.incomeCount += 1;
        stats.hasPeriodActivity = true;

        if (pocketId === 'all' || inc.incomePocketId === pocketId) {
          const key =
            granularity === 'month' ? inc.occurredOn.slice(0, 7) : inc.occurredOn;
          periodIncomeByBucket.set(
            key,
            (periodIncomeByBucket.get(key) ?? 0) + inc.baseAmountMinor,
          );
        }
      }
    } else if (inPeriod) {
      unassignedPeriodIncomesMinor += inc.baseAmountMinor;
    }
  }

  let unassignedPeriodExpensesMinor = 0;
  for (const exp of expenses) {
    const inPeriod = exp.occurredOn >= start && exp.occurredOn <= end;
    const stats = exp.incomePocketId ? statsById.get(exp.incomePocketId) : undefined;
    if (stats) {
      stats.cumulativeExpensesMinor += exp.baseAmountMinor;
      if (inPeriod) {
        stats.periodExpensesMinor += exp.baseAmountMinor;
        stats.expenseCount += 1;
        stats.hasPeriodActivity = true;

        for (const alloc of exp.allocations) {
          stats.categoryTotals.set(
            alloc.categoryId,
            (stats.categoryTotals.get(alloc.categoryId) ?? 0) + alloc.amountMinor,
          );
        }

        if (pocketId === 'all' || exp.incomePocketId === pocketId) {
          const key =
            granularity === 'month' ? exp.occurredOn.slice(0, 7) : exp.occurredOn;
          periodExpenseByBucket.set(
            key,
            (periodExpenseByBucket.get(key) ?? 0) + exp.baseAmountMinor,
          );
        }
      }
    } else if (inPeriod) {
      unassignedPeriodExpensesMinor += exp.baseAmountMinor;
    }
  }

  const visiblePockets = pockets.filter((p) => {
    const s = statsById.get(p.id);
    if (!p.isArchived) return true;
    return Boolean(s && (s.hasPeriodActivity || s.cumulativeIncomesMinor > 0 || s.cumulativeExpensesMinor > 0));
  });

  const allAssignedPeriodIncome = visiblePockets.reduce(
    (sum, p) => sum + (statsById.get(p.id)?.periodIncomesMinor ?? 0),
    0,
  );
  const allAssignedPeriodExpense = visiblePockets.reduce(
    (sum, p) => sum + (statsById.get(p.id)?.periodExpensesMinor ?? 0),
    0,
  );

  const rows: PocketAnalyticsRow[] = visiblePockets.map((pocket) => {
    const s = statsById.get(pocket.id)!;
    const periodNetMinor = s.periodIncomesMinor - s.periodExpensesMinor;
    const cumulativeBalanceMinor =
      s.cumulativeIncomesMinor - s.cumulativeExpensesMinor;

    const consumptionRatePct =
      s.periodIncomesMinor > 0
        ? round1((s.periodExpensesMinor / s.periodIncomesMinor) * 100)
        : null;
    const retentionRatePct =
      s.periodIncomesMinor > 0
        ? round1(((s.periodIncomesMinor - s.periodExpensesMinor) / s.periodIncomesMinor) * 100)
        : null;

    let healthStatus: PocketHealthStatus = 'healthy';
    if (
      s.periodIncomesMinor === 0 &&
      s.periodExpensesMinor === 0 &&
      cumulativeBalanceMinor === 0
    ) {
      healthStatus = 'idle';
    } else if (
      cumulativeBalanceMinor < 0 ||
      (consumptionRatePct !== null && consumptionRatePct > 100)
    ) {
      healthStatus = 'deficit';
    } else if (consumptionRatePct !== null && consumptionRatePct >= 80) {
      healthStatus = 'warning';
    }

    const totalCategorySum = Array.from(s.categoryTotals.values()).reduce(
      (sum, val) => sum + val,
      0,
    );
    const categoryDenominator =
      totalCategorySum > 0 ? totalCategorySum : s.periodExpensesMinor;

    const topCategories: PocketCategoryUsage[] = Array.from(
      s.categoryTotals.entries(),
    )
      .map(([categoryId, amountMinor]) => {
        const cat = categoriesById.get(categoryId);
        return {
          categoryId,
          name: cat?.name ?? 'Sin categoría',
          color: cat?.color ?? '#64748B',
          icon: cat?.icon ?? 'circle-ellipsis',
          amountMinor,
          pct:
            categoryDenominator > 0
              ? round1((amountMinor / categoryDenominator) * 100)
              : 0,
        };
      })
      .sort((a, b) => b.amountMinor - a.amountMinor)
      .slice(0, 3);

    return {
      pocket,
      periodIncomesMinor: s.periodIncomesMinor,
      periodExpensesMinor: s.periodExpensesMinor,
      periodNetMinor,
      cumulativeIncomesMinor: s.cumulativeIncomesMinor,
      cumulativeExpensesMinor: s.cumulativeExpensesMinor,
      cumulativeBalanceMinor,
      consumptionRatePct,
      retentionRatePct,
      incomeSharePct:
        allAssignedPeriodIncome > 0
          ? round1((s.periodIncomesMinor / allAssignedPeriodIncome) * 100)
          : 0,
      expenseSharePct:
        allAssignedPeriodExpense > 0
          ? round1((s.periodExpensesMinor / allAssignedPeriodExpense) * 100)
          : 0,
      incomeCount: s.incomeCount,
      expenseCount: s.expenseCount,
      avgExpenseMinor:
        s.expenseCount > 0
          ? Math.round(s.periodExpensesMinor / s.expenseCount)
          : 0,
      healthStatus,
      topCategories,
    };
  });

  const effectivePocketId =
    pocketId !== 'all' && pocketsById.has(pocketId) ? pocketId : 'all';
  const scopedRows =
    effectivePocketId === 'all'
      ? rows
      : rows.filter((r) => r.pocket.id === effectivePocketId);

  const totalCumulativeBalanceMinor = scopedRows.reduce(
    (sum, r) => sum + r.cumulativeBalanceMinor,
    0,
  );
  const totalPeriodIncomesMinor = scopedRows.reduce(
    (sum, r) => sum + r.periodIncomesMinor,
    0,
  );
  const totalPeriodExpensesMinor = scopedRows.reduce(
    (sum, r) => sum + r.periodExpensesMinor,
    0,
  );
  const totalPeriodNetMinor = totalPeriodIncomesMinor - totalPeriodExpensesMinor;
  const totalPeriodIncomeCount = scopedRows.reduce(
    (sum, r) => sum + r.incomeCount,
    0,
  );
  const totalPeriodExpenseCount = scopedRows.reduce(
    (sum, r) => sum + r.expenseCount,
    0,
  );

  const overallConsumptionRatePct =
    totalPeriodIncomesMinor > 0
      ? round1((totalPeriodExpensesMinor / totalPeriodIncomesMinor) * 100)
      : null;
  const overallRetentionRatePct =
    totalPeriodIncomesMinor > 0
      ? round1(
          ((totalPeriodIncomesMinor - totalPeriodExpensesMinor) /
            totalPeriodIncomesMinor) *
            100,
        )
      : null;
  const averageExpenseMinor =
    totalPeriodExpenseCount > 0
      ? Math.round(totalPeriodExpensesMinor / totalPeriodExpenseCount)
      : 0;

  const byPeriod: PocketTimelinePoint[] = [];
  if (granularity === 'day') {
    for (let i = 0; i < days; i += 1) {
      const key = addDaysYmd(start, i);
      const inc = periodIncomeByBucket.get(key) ?? 0;
      const exp = periodExpenseByBucket.get(key) ?? 0;
      byPeriod.push({
        key,
        label: formatDayLabel(key),
        incomesMinor: inc,
        expensesMinor: exp,
        netMinor: inc - exp,
      });
    }
  } else {
    const startYm = start.slice(0, 7);
    const endYm = end.slice(0, 7);
    let [y, m] = startYm.split('-').map(Number);
    const [ey, em] = endYm.split('-').map(Number);
    while (y < ey || (y === ey && m <= em)) {
      const key = `${y}-${pad2(m)}`;
      const inc = periodIncomeByBucket.get(key) ?? 0;
      const exp = periodExpenseByBucket.get(key) ?? 0;
      byPeriod.push({
        key,
        label: formatMonthLabel(key),
        incomesMinor: inc,
        expensesMinor: exp,
        netMinor: inc - exp,
      });
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
    }
  }

  return {
    periodStart: start,
    periodEnd: end,
    selectedPocketId: effectivePocketId,
    rows,
    scopedRows,
    totalCumulativeBalanceMinor,
    totalPeriodIncomesMinor,
    totalPeriodExpensesMinor,
    totalPeriodNetMinor,
    overallConsumptionRatePct,
    overallRetentionRatePct,
    totalPeriodExpenseCount,
    totalPeriodIncomeCount,
    averageExpenseMinor,
    unassignedPeriodIncomesMinor,
    unassignedPeriodExpensesMinor,
    granularity,
    byPeriod,
  };
}
