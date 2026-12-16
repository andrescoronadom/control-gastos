import { useLiveQuery } from 'dexie-react-hooks';
import { useDatabase } from '../../app/database-context';
import type { Income } from '../../domain/models/income';
import { filterIncomesByGroup } from '../../domain/services/income-summary';

function sortIncomesDesc(a: Income, b: Income): number {
  const byDate = b.occurredOn.localeCompare(a.occurredOn);
  if (byDate !== 0) {
    return byDate;
  }
  return b.createdAt.localeCompare(a.createdAt);
}

export function useIncomes(groupId = 'all') {
  const { db } = useDatabase();

  const incomes = useLiveQuery(async () => {
    const rows = await db.incomes.toArray();
    return filterIncomesByGroup(rows, groupId).sort(sortIncomesDesc);
  }, [db, groupId]);

  return {
    isLoading: incomes === undefined,
    incomes: incomes ?? [],
  };
}

export function useIncomesInRange(start: string, end: string, groupId = 'all') {
  const { db } = useDatabase();

  const incomes = useLiveQuery(async () => {
    const rows = await db.incomes
      .where('occurredOn')
      .between(start, end, true, true)
      .toArray();
    return filterIncomesByGroup(rows, groupId).sort(sortIncomesDesc);
  }, [db, start, end, groupId]);

  return {
    isLoading: incomes === undefined,
    incomes: incomes ?? [],
  };
}

export function useIncome(id: string | undefined) {
  const { db } = useDatabase();

  const income = useLiveQuery(
    async () => (id ? db.incomes.get(id) : undefined),
    [db, id],
  );

  return {
    isLoading: Boolean(id) && income === undefined,
    income,
  };
}
