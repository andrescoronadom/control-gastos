import { afterEach, describe, expect, it } from 'vitest';
import { createId } from '../../domain/services/id';
import {
  createDatabase,
  type AppDatabase,
} from '../../infrastructure/persistence/dexie-db';
import { DexiePaymentAccountRepository } from '../../infrastructure/persistence/repositories/dexie-payment-account-repository';
import { seedDatabase } from '../../infrastructure/persistence/seeds';
import {
  archivePaymentAccount,
  createPaymentAccount,
  deletePaymentAccount,
  restorePaymentAccount,
  updatePaymentAccount,
} from './payment-account-service';

const openDbs: AppDatabase[] = [];

async function setupAccountsDb() {
  const db = createDatabase(`test-${createId()}`);
  openDbs.push(db);
  await db.open();
  await seedDatabase(db);
  return {
    db,
    repos: { paymentAccounts: new DexiePaymentAccountRepository(db) },
  };
}

afterEach(async () => {
  while (openDbs.length > 0) {
    const db = openDbs.pop();
    if (db) await db.delete();
  }
});

describe('payment-account-service', () => {
  it('crea medios propios Nequi y Nu Crédito (cuotas), edita, archiva y elimina', async () => {
    const { db, repos } = await setupAccountsDb();

    const nequi = await createPaymentAccount(repos, {
      name: 'Nequi',
      baseMethod: 'transfer',
    });
    expect(nequi.supportsInstallments).toBe(false);

    const nu = await createPaymentAccount(repos, {
      name: 'Nu Crédito',
      baseMethod: 'credit_card',
      supportsInstallments: true,
      closingDay: 15,
      dueDay: 5,
    });
    expect(nu.supportsInstallments).toBe(true);
    expect(nu.closingDay).toBe(15);

    const updatedNu = await updatePaymentAccount(repos, nu.id, {
      name: 'Nu Mastercard',
      baseMethod: 'credit_card',
      supportsInstallments: true,
    });
    expect(updatedNu.name).toBe('Nu Mastercard');

    await archivePaymentAccount(repos, nequi.id);
    expect((await repos.paymentAccounts.getById(nequi.id))?.isArchived).toBe(
      true,
    );

    await restorePaymentAccount(repos, nequi.id);
    expect((await repos.paymentAccounts.getById(nequi.id))?.isArchived).toBe(
      false,
    );

    await deletePaymentAccount(repos, nequi.id);
    expect(await repos.paymentAccounts.getById(nequi.id)).toBeUndefined();

    const tombstones = await db.syncTombstones.toArray();
    expect(tombstones.some((t) => t.entityType === 'payment_account' && t.entityId === nequi.id)).toBe(true);
  });

  it('impide nombres duplicados activos y eliminar cuentas del sistema', async () => {
    const { repos } = await setupAccountsDb();

    await expect(
      createPaymentAccount(repos, { name: 'Efectivo', baseMethod: 'cash' }),
    ).rejects.toThrow(/Ya existe/);

    await expect(deletePaymentAccount(repos, 'pa-cash')).rejects.toThrow(
      /sistema/,
    );
  });
});
