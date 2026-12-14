import { useLiveQuery } from 'dexie-react-hooks';
import { useDatabase } from '../../app/database-context';
import type { Expense } from '../../domain/models/expense';
import { filterExpensesByGroup } from '../../domain/services/expense-summary';

function sortExpensesDesc(a: Expense, b: Expense): number {
  const byDate = b.occurredOn.localeCompare(a.occurredOn);
  if (byDate !== 0) {
    return byDate;
  }
  return b.createdAt.localeCompare(a.createdAt);
}

export function useExpensesInRange(start: string, end: string) {
  const { db } = useDatabase();

  const expenses = useLiveQuery(async () => {
    const rows = await db.expenses
      .where('occurredOn')
      .between(start, end, true, true)
      .toArray();
    return rows.sort(sortExpensesDesc);
  }, [db, start, end]);

  return {
    isLoading: expenses === undefined,
    expenses: expenses ?? [],
  };
}

export function useRecentExpenses(limit = 5, groupId = 'all') {
  const { db } = useDatabase();

  const expenses = useLiveQuery(async () => {
    const rows = await db.expenses.toArray();
    return filterExpensesByGroup(rows, groupId)
      .sort(sortExpensesDesc)
      .slice(0, limit);
  }, [db, limit, groupId]);

  return {
    isLoading: expenses === undefined,
    expenses: expenses ?? [],
  };
}

export function useExpense(id: string | undefined) {
  const { db } = useDatabase();

  const expense = useLiveQuery(
    async () => (id ? db.expenses.get(id) : undefined),
    [db, id],
  );

  return {
    isLoading: Boolean(id) && expense === undefined,
    expense,
  };
}

export function useCategoryUsage() {
  const { db } = useDatabase();

  const usageMap = useLiveQuery(async () => {
    const rows = await db.allocations.toArray();
    const map = new Map<string, number>();
    for (const row of rows) {
      map.set(row.categoryId, (map.get(row.categoryId) ?? 0) + 1);
    }
    return map;
  }, [db]);

  return usageMap ?? new Map<string, number>();
}
