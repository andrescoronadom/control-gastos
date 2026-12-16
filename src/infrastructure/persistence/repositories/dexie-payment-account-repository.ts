import type { PaymentMethod } from '../../../domain/models/common';
import type { PaymentAccount } from '../../../domain/models/payment-account';
import type { IPaymentAccountRepository } from '../../../domain/ports/repositories';
import { recordSyncTombstone, type AppDatabase } from '../dexie-db';

export class DexiePaymentAccountRepository implements IPaymentAccountRepository {
  constructor(private readonly database: AppDatabase) {}

  async listAll(): Promise<PaymentAccount[]> {
    return this.database.paymentAccounts.orderBy('sortOrder').toArray();
  }

  async getById(id: string): Promise<PaymentAccount | undefined> {
    return this.database.paymentAccounts.get(id);
  }

  async save(account: PaymentAccount): Promise<void> {
    await this.database.paymentAccounts.put({
      ...account,
      updatedAt: new Date().toISOString(),
    });
  }

  async delete(id: string): Promise<void> {
    await this.database.transaction(
      'rw',
      [this.database.paymentAccounts, this.database.syncTombstones],
      async () => {
        await this.database.paymentAccounts.delete(id);
        await recordSyncTombstone(this.database, 'payment_account', id);
      },
    );
  }

  async countUsage(accountId: string, baseMethod?: PaymentMethod): Promise<number> {
    const account = await this.database.paymentAccounts.get(accountId);
    const [expenses, incomes] = await Promise.all([
      this.database.expenses.toArray(),
      this.database.incomes.toArray(),
    ]);

    let count = 0;
    for (const exp of expenses) {
      if (exp.paymentAccountId === accountId) {
        count += 1;
      } else if (
        account?.isSystem &&
        !exp.paymentAccountId &&
        baseMethod &&
        exp.paymentMethod === baseMethod
      ) {
        count += 1;
      }
    }
    for (const inc of incomes) {
      if (inc.paymentAccountId === accountId) {
        count += 1;
      } else if (
        account?.isSystem &&
        !inc.paymentAccountId &&
        baseMethod &&
        inc.paymentMethod === baseMethod
      ) {
        count += 1;
      }
    }
    return count;
  }
}
