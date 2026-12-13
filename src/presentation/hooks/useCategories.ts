import { useLiveQuery } from 'dexie-react-hooks';
import { useDatabase } from '../../app/database-context';

export function useCategories() {
  const { db } = useDatabase();

  const allCategories = useLiveQuery(
    () => db.categories.orderBy('sortOrder').toArray(),
    [db],
  );

  return {
    isLoading: allCategories === undefined,
    allCategories: allCategories ?? [],
    activeCategories: (allCategories ?? []).filter((c) => !c.isArchived),
    archivedCategories: (allCategories ?? []).filter((c) => c.isArchived),
  };
}
