import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { useDatabase } from '../../app/database-context';
import { todayYmd } from '../../domain/services/period';
import { isRecurringDue } from '../../domain/services/recurring-schedule';

export function useRecurringTemplates(today: string = todayYmd()) {
  const { db } = useDatabase();

  const templates = useLiveQuery(async () => {
    const rows = await db.recurringTemplates.toArray();
    rows.sort((a, b) => a.nextDueOn.localeCompare(b.nextDueOn));
    return rows;
  }, [db]);

  const activeTemplates = useMemo(
    () => (templates ?? []).filter((t) => t.isActive),
    [templates],
  );

  const dueTemplates = useMemo(
    () => activeTemplates.filter((t) => isRecurringDue(t, today)),
    [activeTemplates, today],
  );

  return {
    isLoading: templates === undefined,
    templates: templates ?? [],
    activeTemplates,
    dueTemplates,
  };
}
