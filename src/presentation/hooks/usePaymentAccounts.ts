import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useDatabase } from '../../app/database-context';

export function usePaymentAccounts() {
  const { db } = useDatabase();

  const data = useLiveQuery(async () => {
    const [accounts, expenses, incomes] = await Promise.all([
      db.paymentAccounts.orderBy('sortOrder').toArray(),
      db.expenses.toArray(),
      db.incomes.toArray(),
    ]);

    const usageCountByAccountId = new Map<string, number>();
    const systemAccountByMethod = new Map<string, string>();
    for (const acc of accounts) {
      usageCountByAccountId.set(acc.id, 0);
      if (acc.isSystem && !systemAccountByMethod.has(acc.baseMethod)) {
        systemAccountByMethod.set(acc.baseMethod, acc.id);
      }
    }

    for (const exp of expenses) {
      const targetId =
        exp.paymentAccountId ?? systemAccountByMethod.get(exp.paymentMethod);
      if (targetId) {
        usageCountByAccountId.set(
          targetId,
          (usageCountByAccountId.get(targetId) ?? 0) + 1,
        );
      }
    }

    for (const inc of incomes) {
      const targetId =
        inc.paymentAccountId ?? systemAccountByMethod.get(inc.paymentMethod);
      if (targetId) {
        usageCountByAccountId.set(
          targetId,
          (usageCountByAccountId.get(targetId) ?? 0) + 1,
        );
      }
    }

    return { accounts, usageCountByAccountId };
  }, [db]);

  const allAccounts = data?.accounts ?? [];
  const activeAccounts = useMemo(
    () => allAccounts.filter((a) => !a.isArchived),
    [allAccounts],
  );
  const archivedAccounts = useMemo(
    () => allAccounts.filter((a) => a.isArchived),
    [allAccounts],
  );

  return {
    isLoading: data === undefined,
    allAccounts,
    activeAccounts,
    archivedAccounts,
    usageCountByAccountId: data?.usageCountByAccountId ?? new Map<string, number>(),
  };
}
