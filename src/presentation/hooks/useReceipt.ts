import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useDatabase } from '../../app/database-context';

export function useReceipt(receiptId: string | undefined) {
  const { db } = useDatabase();
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  const receipt = useLiveQuery(
    async () => (receiptId ? db.receipts.get(receiptId) : undefined),
    [db, receiptId],
  );

  useEffect(() => {
    if (!receipt?.imageBlob || typeof URL.createObjectURL !== 'function') {
      setObjectUrl(null);
      return;
    }

    const url = URL.createObjectURL(receipt.imageBlob);
    setObjectUrl(url);

    return () => {
      if (typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(url);
      }
    };
  }, [receipt]);

  return {
    isLoading: Boolean(receiptId) && receipt === undefined,
    receipt,
    imageUrl: objectUrl,
  };
}

export function useReceiptsStorageStats() {
  const { db } = useDatabase();

  const stats = useLiveQuery(async () => {
    const rows = await db.receipts.toArray();
    const totalBytes = rows.reduce((sum, r) => sum + (r.sizeBytes || 0), 0);
    return {
      count: rows.length,
      totalKb: Math.round(totalBytes / 1024),
    };
  }, [db]);

  return stats ?? { count: 0, totalKb: 0 };
}
