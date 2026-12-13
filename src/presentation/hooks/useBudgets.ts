import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useDatabase } from '../../app/database-context';
import {
  evaluateBudget,
  type BudgetEvaluation,
} from '../../domain/services/budget-evaluator';
import { todayYmd } from '../../domain/services/period';

export function useBudgets(today: string = todayYmd()) {
  const { db } = useDatabase();

  const data = useLiveQuery(async () => {
    const [budgets, expenses, allocations] = await Promise.all([
      db.budgets.toArray(),
      db.expenses.toArray(),
      db.allocations.toArray(),
    ]);
    budgets.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    return { budgets, expenses, allocations };
  }, [db]);

  const evaluations = useMemo<BudgetEvaluation[]>(() => {
    if (!data) return [];
    return data.budgets.map((budget) =>
      evaluateBudget(budget, data.expenses, data.allocations, today),
    );
  }, [data, today]);

  const activeEvaluations = useMemo(
    () => evaluations.filter((ev) => ev.budget.isActive),
    [evaluations],
  );

  return {
    isLoading: data === undefined,
    budgets: data?.budgets ?? [],
    evaluations,
    activeEvaluations,
  };
}
