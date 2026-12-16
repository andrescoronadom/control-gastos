import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useDatabase } from '../../app/database-context';
import type { IncomePocket } from '../../domain/models/income-pocket';
import {
  computeIncomePocketSummaries,
  type IncomePocketSummary,
  type IncomePocketsBalanceReport,
} from '../../domain/services/income-pocket-balance';

export function useIncomePockets() {
  const { db } = useDatabase();

  const raw = useLiveQuery(async () => {
    const [pockets, incomes, expenses] = await Promise.all([
      db.incomePockets.toArray(),
      db.incomes.toArray(),
      db.expenses.toArray(),
    ]);
    pockets.sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.name.localeCompare(b.name, 'es');
    });
    return { pockets, incomes, expenses };
  }, [db]);

  const allPockets = useMemo<IncomePocket[]>(
    () => raw?.pockets ?? [],
    [raw],
  );
  const activePockets = useMemo(
    () => allPockets.filter((p) => !p.isArchived),
    [allPockets],
  );
  const archivedPockets = useMemo(
    () => allPockets.filter((p) => p.isArchived),
    [allPockets],
  );
  const pocketsById = useMemo(
    () => new Map(allPockets.map((p) => [p.id, p])),
    [allPockets],
  );

  const balanceReport = useMemo<IncomePocketsBalanceReport>(() => {
    if (!raw) {
      return {
        summaries: [],
        byPocketId: new Map<string, IncomePocketSummary>(),
        unassignedIncomesMinor: 0,
        unassignedExpensesMinor: 0,
      };
    }
    return computeIncomePocketSummaries({
      pockets: raw.pockets,
      incomes: raw.incomes,
      expenses: raw.expenses,
    });
  }, [raw]);

  const defaultPocket = useMemo(
    () => activePockets.find((p) => p.isDefault) ?? activePockets[0],
    [activePockets],
  );

  const defaultBusinessPocket = useMemo(
    () =>
      activePockets.find((p) => p.kind === 'business') ??
      defaultPocket,
    [activePockets, defaultPocket],
  );

  return {
    isLoading: raw === undefined,
    allPockets,
    activePockets,
    archivedPockets,
    pocketsById,
    balanceReport,
    defaultPocket,
    defaultBusinessPocket,
  };
}
