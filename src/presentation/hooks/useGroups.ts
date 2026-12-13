import { useLiveQuery } from 'dexie-react-hooks';
import { useDatabase } from '../../app/database-context';

export function useGroups() {
  const { db } = useDatabase();

  const allGroups = useLiveQuery(async () => {
    const rows = await db.groups.toArray();
    return rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }, [db]);

  return {
    isLoading: allGroups === undefined,
    allGroups: allGroups ?? [],
    activeGroups: (allGroups ?? []).filter((g) => !g.isArchived),
    archivedGroups: (allGroups ?? []).filter((g) => g.isArchived),
  };
}
