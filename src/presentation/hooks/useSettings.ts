import { useLiveQuery } from 'dexie-react-hooks';
import { useDatabase } from '../../app/database-context';
import { DEFAULT_SETTINGS } from '../../infrastructure/persistence/seeds';

export function useSettings() {
  const { db } = useDatabase();

  const settings = useLiveQuery(() => db.settings.get('singleton'), [db]);

  return {
    isLoading: settings === undefined,
    settings: settings ?? DEFAULT_SETTINGS,
  };
}
