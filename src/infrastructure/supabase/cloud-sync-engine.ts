import type { SupabaseClient } from '@supabase/supabase-js';
import type { Budget } from '../../domain/models/budget';
import type { Category } from '../../domain/models/category';
import type { Expense } from '../../domain/models/expense';
import type { ExpenseGroup } from '../../domain/models/group';
import type { Income } from '../../domain/models/income';
import type { IncomePocket } from '../../domain/models/income-pocket';
import type { Order, OrderPayment } from '../../domain/models/order';
import type { PaymentAccount } from '../../domain/models/payment-account';
import type { ReceiptAttachment } from '../../domain/models/receipt';
import type { SavingsGoal } from '../../domain/models/savings-goal';
import type {
  AppSettings,
  RecurringTemplate,
} from '../../domain/models/settings';
import type { AppDatabase, SyncEntityType, SyncTombstone } from '../persistence/dexie-db';
import { DEFAULT_SETTINGS } from '../persistence/seeds';

export interface RemoteSyncRow {
  user_id: string;
  entity_type: SyncEntityType;
  entity_id: string;
  payload: Record<string, unknown>;
  updated_at: string;
  deleted_at: string | null;
}

export interface ReceiptMetaPayload {
  id: string;
  mimeType: 'image/webp' | 'image/jpeg';
  sizeBytes: number;
  width: number;
  height: number;
  rawOcrText?: string;
  ocrEngine: 'gemini' | 'tesseract' | 'none';
  createdAt: string;
  storagePath: string;
}

export interface ICloudSyncTransport {
  fetchAllEntities(userId: string): Promise<RemoteSyncRow[]>;
  upsertEntities(rows: RemoteSyncRow[]): Promise<void>;
  uploadReceipt(path: string, blob: Blob, mimeType: string): Promise<void>;
  downloadReceipt(path: string): Promise<Blob | null>;
}

export interface CloudSyncResult {
  pushed: number;
  pulled: number;
  deleted: number;
  receiptsUploaded: number;
  receiptsDownloaded: number;
  syncedAt: string;
}

const DEFAULT_EPOCH = '2025-01-01T00:00:00.000Z';
const RECEIPTS_BUCKET = 'receipts';
const UPSERT_CHUNK_SIZE = 200;

export class SupabaseSyncTransport implements ICloudSyncTransport {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async fetchAllEntities(userId: string): Promise<RemoteSyncRow[]> {
    const pageSize = 1000;
    const allRows: RemoteSyncRow[] = [];
    let from = 0;

    while (true) {
      const { data, error } = await this.client
        .from('sync_entities')
        .select('user_id, entity_type, entity_id, payload, updated_at, deleted_at')
        .eq('user_id', userId)
        .range(from, from + pageSize - 1);

      if (error) {
        throw new Error(`Error consultando datos en Supabase: ${error.message}`);
      }

      const rows = (data ?? []) as RemoteSyncRow[];
      allRows.push(...rows);
      if (rows.length < pageSize) {
        break;
      }
      from += pageSize;
    }

    return allRows;
  }

  async upsertEntities(rows: RemoteSyncRow[]): Promise<void> {
    for (let i = 0; i < rows.length; i += UPSERT_CHUNK_SIZE) {
      const chunk = rows.slice(i, i + UPSERT_CHUNK_SIZE);
      const { error } = await this.client
        .from('sync_entities')
        .upsert(chunk, { onConflict: 'user_id,entity_type,entity_id' });

      if (error) {
        throw new Error(`Error subiendo cambios a Supabase: ${error.message}`);
      }
    }
  }

  async uploadReceipt(
    path: string,
    blob: Blob,
    mimeType: string,
  ): Promise<void> {
    const { error } = await this.client.storage
      .from(RECEIPTS_BUCKET)
      .upload(path, blob, {
        upsert: true,
        contentType: mimeType,
      });

    if (error) {
      throw new Error(`Error subiendo comprobante a Storage: ${error.message}`);
    }
  }

  async downloadReceipt(path: string): Promise<Blob | null> {
    const { data, error } = await this.client.storage
      .from(RECEIPTS_BUCKET)
      .download(path);

    if (error) {
      return null;
    }
    return data ?? null;
  }
}

function toTimestampMs(iso: string | undefined): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

function makeEntityKey(type: SyncEntityType, id: string): string {
  return `${type}:${id}`;
}

function receiptStoragePath(
  userId: string,
  receiptId: string,
  mimeType: 'image/webp' | 'image/jpeg',
): string {
  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  return `${userId}/${receiptId}.${ext}`;
}

function getLocalUpdatedAt(
  type: SyncEntityType,
  entity: Record<string, unknown>,
): string {
  if (typeof entity.updatedAt === 'string' && entity.updatedAt) {
    return entity.updatedAt;
  }
  if (typeof entity.createdAt === 'string' && entity.createdAt) {
    return entity.createdAt;
  }
  if (type === 'recurring_template') {
    return DEFAULT_EPOCH;
  }
  return DEFAULT_EPOCH;
}

interface LocalRecordEntry {
  type: SyncEntityType;
  id: string;
  updatedAt: string;
  payload: Record<string, unknown>;
}

/**
 * Sincroniza bidireccionalmente IndexedDB y Supabase (Last-Write-Wins + tombstones).
 * Preserva todos los datos locales previos del dispositivo antes de subir o combinar.
 */
export async function runCloudSync(params: {
  db: AppDatabase;
  userId: string;
  transport: ICloudSyncTransport;
  onApplyingRemote?: (active: boolean) => void;
}): Promise<CloudSyncResult> {
  const { db, userId, transport, onApplyingRemote } = params;

  const [
    groups,
    categories,
    expenses,
    incomes,
    incomePockets,
    savingsGoals,
    paymentAccounts,
    orders,
    orderPayments,
    budgets,
    recurringTemplates,
    receipts,
    tombstones,
    settingsRow,
    remoteRows,
  ] = await Promise.all([
    db.groups.toArray(),
    db.categories.toArray(),
    db.expenses.toArray(),
    db.incomes.toArray(),
    db.incomePockets.toArray(),
    db.savingsGoals.toArray(),
    db.paymentAccounts.toArray(),
    db.orders.toArray(),
    db.orderPayments.toArray(),
    db.budgets.toArray(),
    db.recurringTemplates.toArray(),
    db.receipts.toArray(),
    db.syncTombstones.toArray(),
    db.settings.get('singleton'),
    transport.fetchAllEntities(userId),
  ]);

  const localEntries = new Map<string, LocalRecordEntry>();
  const receiptById = new Map(receipts.map((r) => [r.id, r]));

  const addLocal = (
    type: SyncEntityType,
    id: string,
    payload: Record<string, unknown>,
  ) => {
    localEntries.set(makeEntityKey(type, id), {
      type,
      id,
      updatedAt: getLocalUpdatedAt(type, payload),
      payload,
    });
  };

  for (const g of groups) addLocal('group', g.id, g as unknown as Record<string, unknown>);
  for (const c of categories) addLocal('category', c.id, c as unknown as Record<string, unknown>);
  for (const e of expenses) addLocal('expense', e.id, e as unknown as Record<string, unknown>);
  for (const inc of incomes) addLocal('income', inc.id, inc as unknown as Record<string, unknown>);
  for (const pkt of incomePockets) addLocal('income_pocket', pkt.id, pkt as unknown as Record<string, unknown>);
  for (const sg of savingsGoals) addLocal('savings_goal', sg.id, sg as unknown as Record<string, unknown>);
  for (const pa of paymentAccounts) addLocal('payment_account', pa.id, pa as unknown as Record<string, unknown>);
  for (const o of orders) addLocal('order', o.id, o as unknown as Record<string, unknown>);
  for (const p of orderPayments) addLocal('order_payment', p.id, p as unknown as Record<string, unknown>);
  for (const b of budgets) addLocal('budget', b.id, b as unknown as Record<string, unknown>);
  for (const r of recurringTemplates) {
    addLocal('recurring_template', r.id, r as unknown as Record<string, unknown>);
  }
  for (const rec of receipts) {
    const meta: ReceiptMetaPayload = {
      id: rec.id,
      mimeType: rec.mimeType,
      sizeBytes: rec.sizeBytes,
      width: rec.width,
      height: rec.height,
      rawOcrText: rec.rawOcrText,
      ocrEngine: rec.ocrEngine,
      createdAt: rec.createdAt,
      storagePath: receiptStoragePath(userId, rec.id, rec.mimeType),
    };
    addLocal('receipt_meta', rec.id, meta as unknown as Record<string, unknown>);
  }

  const tombstoneByKey = new Map<string, SyncTombstone>(
    tombstones.map((t) => [t.key, t]),
  );
  const remoteByKey = new Map<string, RemoteSyncRow>(
    remoteRows.map((r) => [makeEntityKey(r.entity_type, r.entity_id), r]),
  );

  const pushRows: RemoteSyncRow[] = [];
  const receiptsToUpload: Array<{ rec: ReceiptAttachment; storagePath: string }> =
    [];
  const pullRows: RemoteSyncRow[] = [];
  const localDeletes: Array<{ type: SyncEntityType; id: string }> = [];
  const tombstonesToClear: string[] = [];

  const allKeys = new Set<string>([
    ...localEntries.keys(),
    ...tombstoneByKey.keys(),
    ...remoteByKey.keys(),
  ]);

  for (const key of allKeys) {
    const local = localEntries.get(key);
    const tomb = tombstoneByKey.get(key);
    const remote = remoteByKey.get(key);

    if (local) {
      const localMs = toTimestampMs(local.updatedAt);

      if (!remote) {
        pushRows.push({
          user_id: userId,
          entity_type: local.type,
          entity_id: local.id,
          payload: local.payload,
          updated_at: local.updatedAt,
          deleted_at: null,
        });
        if (local.type === 'receipt_meta') {
          const rec = receiptById.get(local.id);
          if (rec) {
            receiptsToUpload.push({
              rec,
              storagePath: String(local.payload.storagePath),
            });
          }
        }
        continue;
      }

      const remoteMs = toTimestampMs(remote.updated_at);
      if (remote.deleted_at) {
        const deletedMs = toTimestampMs(remote.deleted_at);
        if (deletedMs >= localMs) {
          localDeletes.push({ type: local.type, id: local.id });
        } else {
          pushRows.push({
            user_id: userId,
            entity_type: local.type,
            entity_id: local.id,
            payload: local.payload,
            updated_at: local.updatedAt,
            deleted_at: null,
          });
          if (local.type === 'receipt_meta') {
            const rec = receiptById.get(local.id);
            if (rec) {
              receiptsToUpload.push({
                rec,
                storagePath: String(local.payload.storagePath),
              });
            }
          }
        }
        continue;
      }

      if (localMs > remoteMs) {
        pushRows.push({
          user_id: userId,
          entity_type: local.type,
          entity_id: local.id,
          payload: local.payload,
          updated_at: local.updatedAt,
          deleted_at: null,
        });
        if (local.type === 'receipt_meta') {
          const rec = receiptById.get(local.id);
          if (rec) {
            receiptsToUpload.push({
              rec,
              storagePath: String(local.payload.storagePath),
            });
          }
        }
      } else if (remoteMs > localMs) {
        pullRows.push(remote);
      }
      continue;
    }

    if (tomb) {
      const tombMs = toTimestampMs(tomb.deletedAt);
      if (!remote) {
        pushRows.push({
          user_id: userId,
          entity_type: tomb.entityType,
          entity_id: tomb.entityId,
          payload: {},
          updated_at: tomb.deletedAt,
          deleted_at: tomb.deletedAt,
        });
        tombstonesToClear.push(tomb.key);
        continue;
      }

      const remoteMs = toTimestampMs(remote.updated_at);
      if (!remote.deleted_at && tombMs >= remoteMs) {
        pushRows.push({
          user_id: userId,
          entity_type: tomb.entityType,
          entity_id: tomb.entityId,
          payload: {},
          updated_at: tomb.deletedAt,
          deleted_at: tomb.deletedAt,
        });
        tombstonesToClear.push(tomb.key);
      } else if (!remote.deleted_at && remoteMs > tombMs) {
        pullRows.push(remote);
        tombstonesToClear.push(tomb.key);
      } else if (remote.deleted_at) {
        tombstonesToClear.push(tomb.key);
      }
      continue;
    }

    if (remote && !remote.deleted_at) {
      pullRows.push(remote);
    }
  }

  // 1. Subir comprobantes pendientes a Storage antes de publicar metadata
  let receiptsUploaded = 0;
  for (const item of receiptsToUpload) {
    await transport.uploadReceipt(
      item.storagePath,
      item.rec.imageBlob,
      item.rec.mimeType,
    );
    receiptsUploaded += 1;
  }

  // 2. Subir cambios y tombstones a sync_entities
  if (pushRows.length > 0) {
    await transport.upsertEntities(pushRows);
  }

  // 3. Descargar imágenes faltantes de receipts recibidos
  const pulledReceipts: ReceiptAttachment[] = [];
  let receiptsDownloaded = 0;
  for (const row of pullRows) {
    if (row.entity_type !== 'receipt_meta') continue;
    const meta = row.payload as unknown as ReceiptMetaPayload;
    if (!meta?.id || receiptById.has(meta.id)) continue;

    const blob = await transport.downloadReceipt(
      meta.storagePath ||
        receiptStoragePath(userId, meta.id, meta.mimeType ?? 'image/jpeg'),
    );
    if (blob) {
      pulledReceipts.push({
        id: meta.id,
        mimeType: meta.mimeType ?? 'image/jpeg',
        sizeBytes: meta.sizeBytes ?? blob.size,
        width: meta.width ?? 1200,
        height: meta.height ?? 1600,
        imageBlob: blob,
        rawOcrText: meta.rawOcrText,
        ocrEngine: meta.ocrEngine ?? 'none',
        createdAt: meta.createdAt ?? row.updated_at,
      });
      receiptsDownloaded += 1;
    }
  }

  const syncedAt = new Date().toISOString();
  const tables = [
    db.groups,
    db.categories,
    db.expenses,
    db.allocations,
    db.incomes,
    db.incomePockets,
    db.savingsGoals,
    db.paymentAccounts,
    db.orders,
    db.orderPayments,
    db.budgets,
    db.recurringTemplates,
    db.receipts,
    db.syncTombstones,
    db.settings,
  ];

  // 4. Aplicar cambios remotos en IndexedDB sin disparar eco de subida
  onApplyingRemote?.(true);
  try {
    await db.transaction('rw', tables, async () => {
      const pulledGroups: ExpenseGroup[] = [];
      const pulledCategories: Category[] = [];
      const pulledExpenses: Expense[] = [];
      const pulledIncomes: Income[] = [];
      const pulledIncomePockets: IncomePocket[] = [];
      const pulledSavingsGoals: SavingsGoal[] = [];
      const pulledPaymentAccounts: PaymentAccount[] = [];
      const pulledOrders: Order[] = [];
      const pulledPayments: OrderPayment[] = [];
      const pulledBudgets: Budget[] = [];
      const pulledRecurring: RecurringTemplate[] = [];

      for (const row of pullRows) {
        switch (row.entity_type) {
          case 'group':
            pulledGroups.push(row.payload as unknown as ExpenseGroup);
            break;
          case 'category':
            pulledCategories.push(row.payload as unknown as Category);
            break;
          case 'expense':
            pulledExpenses.push(row.payload as unknown as Expense);
            break;
          case 'income':
            pulledIncomes.push(row.payload as unknown as Income);
            break;
          case 'income_pocket':
            pulledIncomePockets.push(row.payload as unknown as IncomePocket);
            break;
          case 'savings_goal':
            pulledSavingsGoals.push(row.payload as unknown as SavingsGoal);
            break;
          case 'payment_account':
            pulledPaymentAccounts.push(row.payload as unknown as PaymentAccount);
            break;
          case 'order':
            pulledOrders.push(row.payload as unknown as Order);
            break;
          case 'order_payment':
            pulledPayments.push(row.payload as unknown as OrderPayment);
            break;
          case 'budget':
            pulledBudgets.push(row.payload as unknown as Budget);
            break;
          case 'recurring_template':
            pulledRecurring.push(row.payload as unknown as RecurringTemplate);
            break;
          case 'receipt_meta':
            break;
        }
      }

      if (pulledGroups.length > 0) await db.groups.bulkPut(pulledGroups);
      if (pulledCategories.length > 0) await db.categories.bulkPut(pulledCategories);
      if (pulledIncomes.length > 0) await db.incomes.bulkPut(pulledIncomes);
      if (pulledIncomePockets.length > 0) await db.incomePockets.bulkPut(pulledIncomePockets);
      if (pulledSavingsGoals.length > 0) await db.savingsGoals.bulkPut(pulledSavingsGoals);
      if (pulledPaymentAccounts.length > 0) await db.paymentAccounts.bulkPut(pulledPaymentAccounts);
      if (pulledOrders.length > 0) await db.orders.bulkPut(pulledOrders);
      if (pulledPayments.length > 0) await db.orderPayments.bulkPut(pulledPayments);
      if (pulledBudgets.length > 0) await db.budgets.bulkPut(pulledBudgets);
      if (pulledRecurring.length > 0) {
        await db.recurringTemplates.bulkPut(pulledRecurring);
      }
      if (pulledReceipts.length > 0) await db.receipts.bulkPut(pulledReceipts);

      for (const exp of pulledExpenses) {
        await db.expenses.put(exp);
        await db.allocations.where('expenseId').equals(exp.id).delete();
        if (exp.allocations && exp.allocations.length > 0) {
          await db.allocations.bulkPut(exp.allocations);
        }
      }

      for (const del of localDeletes) {
        switch (del.type) {
          case 'group':
            await db.groups.delete(del.id);
            break;
          case 'category':
            await db.categories.delete(del.id);
            break;
          case 'expense':
            await db.allocations.where('expenseId').equals(del.id).delete();
            await db.expenses.delete(del.id);
            break;
          case 'income':
            await db.incomes.delete(del.id);
            break;
          case 'income_pocket':
            await db.incomePockets.delete(del.id);
            break;
          case 'savings_goal':
            await db.savingsGoals.delete(del.id);
            break;
          case 'payment_account':
            await db.paymentAccounts.delete(del.id);
            break;
          case 'order':
            await db.orders.delete(del.id);
            break;
          case 'order_payment':
            await db.orderPayments.delete(del.id);
            break;
          case 'budget':
            await db.budgets.delete(del.id);
            break;
          case 'recurring_template':
            await db.recurringTemplates.delete(del.id);
            break;
          case 'receipt_meta':
            await db.receipts.delete(del.id);
            break;
        }
      }

      if (tombstonesToClear.length > 0) {
        await db.syncTombstones.bulkDelete(tombstonesToClear);
      }

      const nextSettings: AppSettings = {
        ...(settingsRow ?? DEFAULT_SETTINGS),
        lastCloudSyncAt: syncedAt,
      };
      await db.settings.put(nextSettings);
    });
  } finally {
    onApplyingRemote?.(false);
  }

  return {
    pushed: pushRows.length,
    pulled: pullRows.length,
    deleted: localDeletes.length,
    receiptsUploaded,
    receiptsDownloaded,
    syncedAt,
  };
}
