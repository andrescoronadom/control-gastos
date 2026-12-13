import type { Budget } from '../models/budget';
import type { Expense, ExpenseAllocation } from '../models/expense';
import { resolvePeriodRange, todayYmd } from './period';

export type BudgetHealthStatus = 'ok' | 'warning' | 'exceeded';

export interface BudgetEvaluation {
  budget: Budget;
  periodStart: string;
  periodEnd: string;
  spentMinor: number;
  remainingMinor: number;
  pctUsed: number;
  status: BudgetHealthStatus;
}

/**
 * Resuelve el rango activo del presupuesto según su periodType.
 */
export function resolveBudgetWindow(
  budget: Pick<Budget, 'periodType' | 'startsOn' | 'endsOn'>,
  today: string = todayYmd(),
): { start: string; end: string } {
  if (budget.periodType === 'custom_range' && budget.startsOn && budget.endsOn) {
    return { start: budget.startsOn, end: budget.endsOn };
  }
  return resolvePeriodRange('month', today);
}

/**
 * Evalúa el consumo de un presupuesto frente a las asignaciones reales en su periodo activo.
 * Semáforo: < warnThresholdPct -> ok (verde), warnThresholdPct..99.9 -> warning (ámbar), >= 100 -> exceeded (rojo).
 */
export function evaluateBudget(
  budget: Budget,
  expenses: ReadonlyArray<Expense>,
  allocations: ReadonlyArray<ExpenseAllocation>,
  today: string = todayYmd(),
): BudgetEvaluation {
  const { start, end } = resolveBudgetWindow(budget, today);
  const expenseDateById = new Map(expenses.map((e) => [e.id, e.occurredOn]));

  let spentMinor = 0;
  for (const alloc of allocations) {
    const matchesTarget =
      budget.targetType === 'group'
        ? alloc.groupId === budget.targetId
        : alloc.categoryId === budget.targetId;
    if (!matchesTarget) continue;

    const occurredOn = expenseDateById.get(alloc.expenseId);
    if (!occurredOn || occurredOn < start || occurredOn > end) continue;

    spentMinor += alloc.amountMinor;
  }

  const remainingMinor = budget.limitAmountMinor - spentMinor;
  const pctUsed =
    budget.limitAmountMinor > 0
      ? Math.round((spentMinor / budget.limitAmountMinor) * 1000) / 10
      : spentMinor > 0
        ? 100
        : 0;

  let status: BudgetHealthStatus = 'ok';
  if (pctUsed >= 100) {
    status = 'exceeded';
  } else if (pctUsed >= budget.warnThresholdPct) {
    status = 'warning';
  }

  return {
    budget,
    periodStart: start,
    periodEnd: end,
    spentMinor,
    remainingMinor,
    pctUsed,
    status,
  };
}
