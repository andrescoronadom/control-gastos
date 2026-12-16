// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { createExpense, updateExpense } from '../../application/expenses/expense-service';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../persistence/dexie-db';
import { DexieCategoryRepository } from '../persistence/repositories/dexie-category-repository';
import { DexieExpenseRepository } from '../persistence/repositories/dexie-expense-repository';
import { DexieGroupRepository } from '../persistence/repositories/dexie-group-repository';
import { DexieSettingsRepository } from '../persistence/repositories/dexie-settings-repository';
import { DEFAULT_GROUP_IDS, seedDatabase } from '../persistence/seeds';
import {
  runCloudSync,
  type ICloudSyncTransport,
  type RemoteSyncRow,
} from './cloud-sync-engine';

const openDbs: AppDatabase[] = [];

class InMemoryCloudTransport implements ICloudSyncTransport {
  readonly rows = new Map<string, RemoteSyncRow>();
  readonly blobs = new Map<string, Blob>();

  async fetchAllEntities(userId: string): Promise<RemoteSyncRow[]> {
    return Array.from(this.rows.values()).filter((r) => r.user_id === userId);
  }

  async upsertEntities(rows: RemoteSyncRow[]): Promise<void> {
    for (const row of rows) {
      this.rows.set(`${row.user_id}:${row.entity_type}:${row.entity_id}`, row);
    }
  }

  async uploadReceipt(path: string, blob: Blob): Promise<void> {
    this.blobs.set(path, blob);
  }

  async downloadReceipt(path: string): Promise<Blob | null> {
    return this.blobs.get(path) ?? null;
  }
}

async function createSeededDeviceDb(): Promise<AppDatabase> {
  const database = createDatabase(`test-${createId()}`);
  openDbs.push(database);
  await database.open();
  await seedDatabase(database);
  return database;
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('cloud-sync-engine integration', () => {
  it('sincroniza Celular -> Nube -> PC preservando gastos divididos, pedidos, presupuestos y comprobante Blob', async () => {
    const phoneDb = await createSeededDeviceDb();
    const pcDb = await createSeededDeviceDb();
    const transport = new InMemoryCloudTransport();
    const userId = 'user-123';

    const phoneRepos = {
      expenses: new DexieExpenseRepository(phoneDb),
      groups: new DexieGroupRepository(phoneDb),
      categories: new DexieCategoryRepository(phoneDb),
      settings: new DexieSettingsRepository(phoneDb),
    };

    const receiptBytes = new Uint8Array([10, 20, 30, 40, 50]);
    const receiptBlob = new Blob([receiptBytes], { type: 'image/webp' });

    const createdExp = await createExpense(
      phoneRepos,
      {
        amountMinor: 100000,
        occurredOn: '2026-12-12',
        merchant: 'Mayorista Repostero',
        paymentMethod: 'transfer',
        groupId: DEFAULT_GROUP_IDS.business,
        categoryId: 'cat-insumos',
        allocations: [
          {
            groupId: DEFAULT_GROUP_IDS.business,
            categoryId: 'cat-insumos',
            amountMinor: 70000,
          },
          {
            groupId: DEFAULT_GROUP_IDS.personal,
            categoryId: 'cat-mercado-hogar',
            amountMinor: 30000,
          },
        ],
      },
      {
        today: '2026-12-12',
        receipt: {
          compressed: {
            blob: receiptBlob,
            mimeType: 'image/webp',
            sizeBytes: receiptBytes.length,
            width: 800,
            height: 1000,
          },
          ocrEngine: 'tesseract',
        },
      },
    );

    const nowIso = '2026-12-12T18:00:00.000Z';
    await phoneDb.orders.put({
      id: 'ord-cloud-1',
      orderNumber: 'QG-777',
      origin: 'manual',
      customerName: 'Valentina Arias',
      groupId: DEFAULT_GROUP_IDS.business,
      items: [
        {
          description: 'Torta Tres Leches',
          quantity: 1,
          unitPriceMinor: 120000,
          totalPriceMinor: 120000,
        },
      ],
      subtotalMinor: 120000,
      deliveryFeeMinor: 0,
      discountMinor: 0,
      totalAmountMinor: 120000,
      currency: 'COP',
      orderedOn: '2026-12-12',
      status: 'in_progress',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    await phoneDb.budgets.put({
      id: 'bud-cloud-1',
      name: 'Tope Emprendimiento',
      targetType: 'group',
      targetId: DEFAULT_GROUP_IDS.business,
      periodType: 'monthly',
      limitAmountMinor: 600000,
      warnThresholdPct: 75,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    await phoneDb.incomes.put({
      id: 'inc-cloud-1',
      amountMinor: 2_000_000,
      currency: 'COP',
      baseAmountMinor: 2_000_000,
      savedAmountMinor: 200_000,
      savedPct: 10,
      occurredOn: '2026-12-15',
      title: 'Sueldo Diciembre',
      sourceTag: 'sueldo',
      groupId: DEFAULT_GROUP_IDS.personal,
      paymentMethod: 'transfer',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    // 1. Subir desde celular a Supabase (transport en memoria)
    const phoneSync = await runCloudSync({
      db: phoneDb,
      userId,
      transport,
    });
    expect(phoneSync.pushed).toBeGreaterThanOrEqual(4);
    expect(phoneSync.receiptsUploaded).toBe(1);

    // 2. Descargar en PC recién abierto
    const pcSync = await runCloudSync({
      db: pcDb,
      userId,
      transport,
    });
    expect(pcSync.pulled).toBeGreaterThanOrEqual(4);
    expect(pcSync.receiptsDownloaded).toBe(1);

    const pcExpense = await pcDb.expenses.get(createdExp.id);
    expect(pcExpense?.merchant).toBe('Mayorista Repostero');
    expect(pcExpense?.totalAmountMinor).toBe(100000);

    const pcAllocs = await pcDb.allocations
      .where('expenseId')
      .equals(createdExp.id)
      .toArray();
    expect(pcAllocs).toHaveLength(2);

    const pcOrder = await pcDb.orders.get('ord-cloud-1');
    expect(pcOrder?.customerName).toBe('Valentina Arias');

    const pcBudget = await pcDb.budgets.get('bud-cloud-1');
    expect(pcBudget?.name).toBe('Tope Emprendimiento');

    const pcIncome = await pcDb.incomes.get('inc-cloud-1');
    expect(pcIncome?.title).toBe('Sueldo Diciembre');
    expect(pcIncome?.savedAmountMinor).toBe(200_000);

    const pcReceipt = await pcDb.receipts.get(createdExp.receiptId!);
    expect(pcReceipt).toBeDefined();
    const downloadedBytes = new Uint8Array(await pcReceipt!.imageBlob.arrayBuffer());
    expect(Array.from(downloadedBytes)).toEqual(Array.from(receiptBytes));
  });

  it('aplica Last-Write-Wins en ediciones y propaga eliminaciones mediante tombstones', async () => {
    const phoneDb = await createSeededDeviceDb();
    const pcDb = await createSeededDeviceDb();
    const transport = new InMemoryCloudTransport();
    const userId = 'user-123';

    const phoneRepos = {
      expenses: new DexieExpenseRepository(phoneDb),
      groups: new DexieGroupRepository(phoneDb),
      categories: new DexieCategoryRepository(phoneDb),
      settings: new DexieSettingsRepository(phoneDb),
    };
    const pcRepos = {
      expenses: new DexieExpenseRepository(pcDb),
      groups: new DexieGroupRepository(pcDb),
      categories: new DexieCategoryRepository(pcDb),
      settings: new DexieSettingsRepository(pcDb),
    };

    const created = await createExpense(
      phoneRepos,
      {
        amountMinor: 50000,
        occurredOn: '2026-12-12',
        merchant: 'Tienda Original',
        paymentMethod: 'cash',
        groupId: DEFAULT_GROUP_IDS.personal,
        categoryId: 'cat-mercado-hogar',
      },
      { today: '2026-12-12' },
    );

    await runCloudSync({ db: phoneDb, userId, transport });
    await runCloudSync({ db: pcDb, userId, transport });

    // Esperar 5ms para garantizar timestamp estrictamente mayor al editar en PC
    await new Promise((r) => setTimeout(r, 5));

    await updateExpense(
      pcRepos,
      created.id,
      {
        amountMinor: 55000,
        occurredOn: '2026-12-12',
        merchant: 'Tienda Editada en PC',
        paymentMethod: 'transfer',
        groupId: DEFAULT_GROUP_IDS.personal,
        categoryId: 'cat-mercado-hogar',
      },
      { allowDuplicate: true, today: '2026-12-12' },
    );

    await runCloudSync({ db: pcDb, userId, transport });
    await runCloudSync({ db: phoneDb, userId, transport });

    const phoneUpdated = await phoneDb.expenses.get(created.id);
    expect(phoneUpdated?.merchant).toBe('Tienda Editada en PC');
    expect(phoneUpdated?.totalAmountMinor).toBe(55000);

    // Esperar 5ms y eliminar en celular -> genera tombstone -> se borra en PC
    await new Promise((r) => setTimeout(r, 5));
    await phoneRepos.expenses.delete(created.id);
    expect(await phoneDb.syncTombstones.count()).toBe(1);

    await runCloudSync({ db: phoneDb, userId, transport });
    expect(await phoneDb.syncTombstones.count()).toBe(0);

    await runCloudSync({ db: pcDb, userId, transport });
    expect(await pcDb.expenses.get(created.id)).toBeUndefined();
    expect(
      await pcDb.allocations.where('expenseId').equals(created.id).count(),
    ).toBe(0);
  });
});
