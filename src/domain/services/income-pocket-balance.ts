import type { Expense } from '../models/expense';
import type { Income } from '../models/income';
import type { IncomePocket } from '../models/income-pocket';

export interface IncomePocketSummary {
  pocket: IncomePocket;
  totalIncomesMinor: number;
  totalExpensesMinor: number;
  balanceMinor: number;
  incomeCount: number;
  expenseCount: number;
}

export interface IncomePocketsBalanceReport {
  summaries: IncomePocketSummary[];
  byPocketId: Map<string, IncomePocketSummary>;
  unassignedIncomesMinor: number;
  unassignedExpensesMinor: number;
}

/**
 * Calcula ingresos, egresos y saldo disponible por cada bolsa de ingreso.
 */
export function computeIncomePocketSummaries(params: {
  pockets: ReadonlyArray<IncomePocket>;
  incomes: ReadonlyArray<Income>;
  expenses: ReadonlyArray<Expense>;
}): IncomePocketsBalanceReport {
  const { pockets, incomes, expenses } = params;

  const statsById = new Map<
    string,
    {
      totalIncomesMinor: number;
      totalExpensesMinor: number;
      incomeCount: number;
      expenseCount: number;
    }
  >();
  for (const pocket of pockets) {
    statsById.set(pocket.id, {
      totalIncomesMinor: 0,
      totalExpensesMinor: 0,
      incomeCount: 0,
      expenseCount: 0,
    });
  }

  let unassignedIncomesMinor = 0;
  for (const inc of incomes) {
    const bucket = inc.incomePocketId ? statsById.get(inc.incomePocketId) : undefined;
    if (bucket) {
      bucket.totalIncomesMinor += inc.baseAmountMinor;
      bucket.incomeCount += 1;
    } else {
      unassignedIncomesMinor += inc.baseAmountMinor;
    }
  }

  let unassignedExpensesMinor = 0;
  for (const exp of expenses) {
    const bucket = exp.incomePocketId ? statsById.get(exp.incomePocketId) : undefined;
    if (bucket) {
      bucket.totalExpensesMinor += exp.baseAmountMinor;
      bucket.expenseCount += 1;
    } else {
      unassignedExpensesMinor += exp.baseAmountMinor;
    }
  }

  const summaries: IncomePocketSummary[] = pockets.map((pocket) => {
    const s = statsById.get(pocket.id) ?? {
      totalIncomesMinor: 0,
      totalExpensesMinor: 0,
      incomeCount: 0,
      expenseCount: 0,
    };
    return {
      pocket,
      totalIncomesMinor: s.totalIncomesMinor,
      totalExpensesMinor: s.totalExpensesMinor,
      balanceMinor: s.totalIncomesMinor - s.totalExpensesMinor,
      incomeCount: s.incomeCount,
      expenseCount: s.expenseCount,
    };
  });

  const byPocketId = new Map(summaries.map((s) => [s.pocket.id, s]));

  return {
    summaries,
    byPocketId,
    unassignedIncomesMinor,
    unassignedExpensesMinor,
  };
}
