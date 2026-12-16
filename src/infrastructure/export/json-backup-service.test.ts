// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest';
import { DomainValidationError } from '../../application/errors';
import type { ExpenseAllocation } from '../../domain/models/expense';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../persistence/dexie-db';
import { DEFAULT_GROUP_IDS, seedDatabase } from '../persistence/seeds';
import {
  exportJsonBackup,
  importJsonBackup,
} from './json-backup-service';

const openDbs: AppDatabase[] = [];

afterEach(async () => {
  while (openDbs.length > 0) {
    const database = openDbs.pop();
    if (database) {
      await database.delete();
    }
  }
});

describe('json-backup-service integration', () => {
  it('ejecuta el ciclo completo Exportar JSON -> Borrar base local -> Restaurar JSON incluyendo recibos Blob', async () => {
    const database = createDatabase(`test-${createId()}`);
    openDbs.push(database);
    await database.open();
    await seedDatabase(database);

    const nowIso = '2026-12-12T15:00:00.000Z';
    const receiptBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const receiptBlob = new Blob([receiptBytes], { type: 'image/webp' });

    await database.receipts.put({
      id: 'rec-1',
      mimeType: 'image/webp',
      sizeBytes: receiptBytes.length,
      width: 640,
      height: 480,
      imageBlob: receiptBlob,
      ocrEngine: 'tesseract',
      createdAt: nowIso,
    });

    const alloc: ExpenseAllocation = {
      id: 'alloc-1',
      expenseId: 'exp-1',
      groupId: DEFAULT_GROUP_IDS.business,
      categoryId: 'cat-insumos',
      orderId: 'ord-1',
      amountMinor: 85000,
    };

    await database.expenses.put({
      id: 'exp-1',
      totalAmountMinor: 85000,
      baseAmountMinor: 85000,
      currency: 'COP',
      occurredOn: '2026-12-12',
      merchant: 'Harinas del Norte',
      paymentMethod: 'transfer',
      source: 'ocr_tesseract',
      receiptId: 'rec-1',
      tags: [],
      allocations: [alloc],
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    await database.allocations.put(alloc);

    await database.orders.put({
      id: 'ord-1',
      orderNumber: 'QG-500',
      origin: 'manual',
      customerName: 'Carolina Vélez',
      groupId: DEFAULT_GROUP_IDS.business,
      items: [
        {
          description: 'Cheesecake',
          quantity: 1,
          unitPriceMinor: 140000,
          totalPriceMinor: 140000,
        },
      ],
      subtotalMinor: 140000,
      deliveryFeeMinor: 0,
      discountMinor: 0,
      totalAmountMinor: 140000,
      currency: 'COP',
      orderedOn: '2026-12-12',
      status: 'in_progress',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    await database.orderPayments.put({
      id: 'pay-1',
      orderId: 'ord-1',
      amountMinor: 70000,
      currency: 'COP',
      paidOn: '2026-12-12',
      paymentMethod: 'transfer',
      status: 'confirmed',
      createdAt: nowIso,
    });

    await database.budgets.put({
      id: 'bud-1',
      name: 'Topes Negocio',
      targetType: 'group',
      targetId: DEFAULT_GROUP_IDS.business,
      periodType: 'monthly',
      limitAmountMinor: 500000,
      warnThresholdPct: 75,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    await database.recurringTemplates.put({
      id: 'tpl-1',
      title: 'Internet',
      merchant: 'Movistar',
      amountMinor: 90000,
      currency: 'COP',
      groupId: DEFAULT_GROUP_IDS.business,
      categoryId: 'cat-insumos',
      paymentMethod: 'transfer',
      frequency: 'monthly',
      nextDueOn: '2027-01-12',
      isActive: true,
    });

    await database.incomes.put({
      id: 'inc-1',
      amountMinor: 1_500_000,
      currency: 'COP',
      baseAmountMinor: 1_500_000,
      savedAmountMinor: 150_000,
      savedPct: 10,
      occurredOn: '2026-12-15',
      title: 'Freelance diseño',
      sourceTag: 'freelance',
      groupId: DEFAULT_GROUP_IDS.personal,
      paymentMethod: 'transfer',
      createdAt: nowIso,
      updatedAt: nowIso,
    });

    // 1. Exportar JSON
    const exported = await exportJsonBackup(database, {
      includeReceipts: true,
    });
    const rawJson = JSON.stringify(exported);
    expect(exported.version).toBe(2);
    expect(exported.incomes).toHaveLength(1);
    expect(exported.receipts).toHaveLength(1);

    // 2. Borrar toda la base local
    await Promise.all([
      database.groups.clear(),
      database.categories.clear(),
      database.expenses.clear(),
      database.allocations.clear(),
      database.incomes.clear(),
      database.savingsGoals.clear(),
      database.orders.clear(),
      database.orderPayments.clear(),
      database.budgets.clear(),
      database.recurringTemplates.clear(),
      database.receipts.clear(),
      database.settings.clear(),
    ]);

    expect(await database.expenses.count()).toBe(0);
    expect(await database.incomes.count()).toBe(0);
    expect(await database.orders.count()).toBe(0);
    expect(await database.receipts.count()).toBe(0);

    // 3. Restaurar JSON
    const summary = await importJsonBackup(database, rawJson);
    expect(summary.expenses).toBe(1);
    expect(summary.incomes).toBe(1);
    expect(summary.orders).toBe(1);
    expect(summary.orderPayments).toBe(1);
    expect(summary.budgets).toBe(1);
    expect(summary.recurringTemplates).toBe(1);
    expect(summary.receipts).toBe(1);

    const restoredExpense = await database.expenses.get('exp-1');
    expect(restoredExpense?.merchant).toBe('Harinas del Norte');

    const restoredReceipt = await database.receipts.get('rec-1');
    expect(restoredReceipt).toBeDefined();
    expect(restoredReceipt?.sizeBytes).toBe(receiptBytes.length);
    const restoredBuffer = new Uint8Array(
      await restoredReceipt!.imageBlob.arrayBuffer(),
    );
    expect(Array.from(restoredBuffer)).toEqual(Array.from(receiptBytes));

    // 4. Retrocompatibilidad restaurando respaldo v1 sin campo incomes
    const legacyV1Payload = {
      ...exported,
      version: 1,
    };
    delete (legacyV1Payload as Record<string, unknown>).incomes;
    delete (legacyV1Payload as Record<string, unknown>).savingsGoals;
    const legacySummary = await importJsonBackup(
      database,
      JSON.stringify(legacyV1Payload),
    );
    expect(legacySummary.incomes).toBe(0);
    expect(legacySummary.expenses).toBe(1);
  });

  it('rechaza archivos JSON corruptos o con versión incompatible', async () => {
    const database = createDatabase(`test-${createId()}`);
    openDbs.push(database);
    await database.open();

    await expect(
      importJsonBackup(database, '{not-valid-json'),
    ).rejects.toBeInstanceOf(DomainValidationError);

    await expect(
      importJsonBackup(database, JSON.stringify({ version: 99 })),
    ).rejects.toBeInstanceOf(DomainValidationError);
  });
});
