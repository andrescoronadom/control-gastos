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
  fetchAllEntities(userId: string, since?: string): Promise<RemoteSyncRow[]>;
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
const RECEIPT_CONCURRENCY = 4;

async function runWithConcurrency<T>(
  items: ReadonlyArray<T>,
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  if (items.length === 0) return;
  const maxWorkers = Math.min(limit, items.length);
  let nextIndex = 0;

  await Promise.all(
    Array.from({ length: maxWorkers }, async () => {
      while (nextIndex < items.length) {
        const idx = nextIndex;
        nextIndex += 1;
        await worker(items[idx]);
      }
    }),
  );
}

export class SupabaseSyncTransport implements ICloudSyncTransport {
  private readonly client: SupabaseClient;

  constructor(client: SupabaseClient) {
    this.client = client;
  }

  async fetchAllEntities(userId: string, since?: string): Promise<RemoteSyncRow[]> {
    const pageSize = 1000;
    const allRows: RemoteSyncRow[] = [];
    let from = 0;

    while (true) {
      let query = this.client
        .from('sync_entities')
        .select('user_id, entity_type, entity_id, payload, updated_at, deleted_at')
        .eq('user_id', userId);

      if (since) {
        query = query.gt('updated_at', since);
      }

      const { data, error } = await query.range(from, from + pageSize - 1);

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
 * Fast-path de subida O(1): sincroniza hacia Supabase únicamente las entidades
 * modificadas localmente (leídas por clave primaria sin escanear tablas completas).
 */
export async function pushDirtyEntities(params: {
  db: AppDatabase;
  userId: string;
  transport: ICloudSyncTransport;
  keys: ReadonlyArray<string>;
}): Promise<CloudSyncResult> {
  const { db, userId, transport, keys } = params;
  const nowIso = new Date().toISOString();
  const pushRows: RemoteSyncRow[] = [];
  const receiptsToUpload: Array<{ rec: ReceiptAttachment; storagePath: string }> =
    [];
  const tombstonesToClear: string[] = [];

  const uniqueKeys = Array.from(new Set(keys));
  const readResults = await Promise.all(
    uniqueKeys.map(async (key) => {
      const sepIdx = key.indexOf(':');
      if (sepIdx <= 0) return null;
      const type = key.slice(0, sepIdx) as SyncEntityType;
      const id = key.slice(sepIdx + 1);
      if (!id) return null;

      let record: Record<string, unknown> | undefined;
      let receipt: ReceiptAttachment | undefined;

      switch (type) {
        case 'group':
          record = (await db.groups.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'category':
          record = (await db.categories.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'expense':
          record = (await db.expenses.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'income':
          record = (await db.incomes.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'income_pocket':
          record = (await db.incomePockets.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'savings_goal':
          record = (await db.savingsGoals.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'payment_account':
          record = (await db.paymentAccounts.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'order':
          record = (await db.orders.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'order_payment':
          record = (await db.orderPayments.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'budget':
          record = (await db.budgets.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'recurring_template':
          record = (await db.recurringTemplates.get(id)) as unknown as Record<string, unknown> | undefined;
          break;
        case 'receipt_meta': {
          receipt = await db.receipts.get(id);
          if (receipt) {
            const meta: ReceiptMetaPayload = {
              id: receipt.id,
              mimeType: receipt.mimeType,
              sizeBytes: receipt.sizeBytes,
              width: receipt.width,
              height: receipt.height,
              rawOcrText: receipt.rawOcrText,
              ocrEngine: receipt.ocrEngine,
              createdAt: receipt.createdAt,
              storagePath: receiptStoragePath(userId, receipt.id, receipt.mimeType),
            };
            record = meta as unknown as Record<string, unknown>;
          }
          break;
        }
      }

      if (record) {
        return { kind: 'upsert' as const, type, id, record, receipt };
      }

      const tomb = await db.syncTombstones.get(key);
      if (tomb) {
        return { kind: 'delete' as const, type, id, tomb };
      }
      return null;
    }),
  );

  for (const item of readResults) {
    if (!item) continue;
    if (item.kind === 'upsert') {
      pushRows.push({
        user_id: userId,
        entity_type: item.type,
        entity_id: item.id,
        payload: item.record,
        updated_at: getLocalUpdatedAt(item.type, item.record),
        deleted_at: null,
      });
      if (item.type === 'receipt_meta' && item.receipt) {
        receiptsToUpload.push({
          rec: item.receipt,
          storagePath: String(item.record.storagePath),
        });
      }
    } else {
      pushRows.push({
        user_id: userId,
        entity_type: item.type,
        entity_id: item.id,
        payload: {},
        updated_at: item.tomb.deletedAt,
        deleted_at: item.tomb.deletedAt,
      });
      tombstonesToClear.push(item.tomb.key);
    }
  }

  let receiptsUploaded = 0;
  await runWithConcurrency(receiptsToUpload, RECEIPT_CONCURRENCY, async (item) => {
    await transport.uploadReceipt(
      item.storagePath,
      item.rec.imageBlob,
      item.rec.mimeType,
    );
    receiptsUploaded += 1;
  });

  if (pushRows.length > 0) {
    await transport.upsertEntities(pushRows);
  }

  if (tombstonesToClear.length > 0) {
    await db.syncTombstones.bulkDelete(tombstonesToClear);
  }

  return {
    pushed: pushRows.length,
    pulled: 0,
    deleted: tombstonesToClear.length,
    receiptsUploaded,
    receiptsDownloaded: 0,
    syncedAt: nowIso,
  };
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

  const settingsRow = await db.settings.get('singleton');
  const lastSyncAt = settingsRow?.lastCloudSyncAt;
  const lastSyncMs = toTimestampMs(lastSyncAt);
  const isIncremental = Boolean(lastSyncAt && lastSyncMs > 0);
  // Margen de 5 s para evitar perder registros por diferencias mínimas de reloj
  const sinceIso = isIncremental
    ? new Date(Math.max(0, lastSyncMs - 5000)).toISOString()
    : undefined;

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
    isIncremental && sinceIso
      ? db.receipts.where('createdAt').aboveOrEqual(sinceIso).toArray()
      : db.receipts.toArray(),
    db.syncTombstones.toArray(),
    transport.fetchAllEntities(userId, sinceIso),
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

  const sinceMs = sinceIso ? toTimestampMs(sinceIso) : 0;

  for (const key of allKeys) {
    const local = localEntries.get(key);
    const tomb = tombstoneByKey.get(key);
    const remote = remoteByKey.get(key);

    if (local) {
      const localMs = toTimestampMs(local.updatedAt);

      if (!remote) {
        // En modo incremental solo subimos registros locales nuevos/modificados desde la última sync
        if (!isIncremental || localMs >= sinceMs) {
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

  // 1. Subir comprobantes pendientes a Storage (concurrencia acotada)
  let receiptsUploaded = 0;
  await runWithConcurrency(receiptsToUpload, RECEIPT_CONCURRENCY, async (item) => {
    await transport.uploadReceipt(
      item.storagePath,
      item.rec.imageBlob,
      item.rec.mimeType,
    );
    receiptsUploaded += 1;
  });

  // 2. Subir cambios y tombstones a sync_entities
  if (pushRows.length > 0) {
    await transport.upsertEntities(pushRows);
  }

  // 3. Descargar imágenes faltantes de receipts recibidos (concurrencia acotada)
  const receiptsToDownload: ReceiptMetaPayload[] = [];
  for (const row of pullRows) {
    if (row.entity_type !== 'receipt_meta') continue;
    const meta = row.payload as unknown as ReceiptMetaPayload;
    if (!meta?.id || receiptById.has(meta.id)) continue;
    receiptsToDownload.push({
      ...meta,
      createdAt: meta.createdAt ?? row.updated_at,
    });
  }

  const pulledReceipts: ReceiptAttachment[] = [];
  let receiptsDownloaded = 0;
  await runWithConcurrency(receiptsToDownload, RECEIPT_CONCURRENCY, async (meta) => {
    // Verificar si ya existe localmente sin haber cargado todos los blobs en RAM
    const existsLocally = await db.receipts.get(meta.id);
    if (existsLocally) return;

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
        createdAt: meta.createdAt,
      });
      receiptsDownloaded += 1;
    }
  });

  const syncedAt = new Date().toISOString();
  const hasRemoteMutations =
    pullRows.length > 0 ||
    localDeletes.length > 0 ||
    tombstonesToClear.length > 0;
  const shouldUpdateSettings =
    !isIncremental || hasRemoteMutations || pushRows.length > 0;

  if (hasRemoteMutations || shouldUpdateSettings) {
    // 4. Aplicar cambios remotos en IndexedDB sin disparar eco de subida
    // y bloqueando únicamente las tablas afectadas
    const affectedTypes = new Set<SyncEntityType>();
    for (const row of pullRows) affectedTypes.add(row.entity_type);
    for (const del of localDeletes) affectedTypes.add(del.type);

    const tables: Array<(typeof db)[keyof typeof db]> = [];
    if (affectedTypes.has('group')) tables.push(db.groups);
    if (affectedTypes.has('category')) tables.push(db.categories);
    if (affectedTypes.has('expense')) {
      tables.push(db.expenses, db.allocations);
    }
    if (affectedTypes.has('income')) tables.push(db.incomes);
    if (affectedTypes.has('income_pocket')) tables.push(db.incomePockets);
    if (affectedTypes.has('savings_goal')) tables.push(db.savingsGoals);
    if (affectedTypes.has('payment_account')) tables.push(db.paymentAccounts);
    if (affectedTypes.has('order')) tables.push(db.orders);
    if (affectedTypes.has('order_payment')) tables.push(db.orderPayments);
    if (affectedTypes.has('budget')) tables.push(db.budgets);
    if (affectedTypes.has('recurring_template')) {
      tables.push(db.recurringTemplates);
    }
    if (pulledReceipts.length > 0 || affectedTypes.has('receipt_meta')) {
      tables.push(db.receipts);
    }
    if (tombstonesToClear.length > 0) tables.push(db.syncTombstones);
    if (shouldUpdateSettings) tables.push(db.settings);

    const uniqueTables = Array.from(new Set(tables));

    onApplyingRemote?.(true);
    try {
      await db.transaction(
        'rw',
        uniqueTables as unknown as Parameters<typeof db.transaction>[1],
        async () => {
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

          if (shouldUpdateSettings) {
            const nextSettings: AppSettings = {
              ...(settingsRow ?? DEFAULT_SETTINGS),
              lastCloudSyncAt: syncedAt,
            };
            await db.settings.put(nextSettings);
          }
        },
      );
    } finally {
      onApplyingRemote?.(false);
    }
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
