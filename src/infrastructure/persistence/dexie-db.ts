import Dexie, { type Table } from 'dexie';
import type { Budget } from '../../domain/models/budget';
import type { Category } from '../../domain/models/category';
import type { Expense, ExpenseAllocation } from '../../domain/models/expense';
import type { ExpenseGroup } from '../../domain/models/group';
import type { Income } from '../../domain/models/income';
import type { IncomePocket } from '../../domain/models/income-pocket';
import type { Order, OrderPayment } from '../../domain/models/order';
import type { PaymentAccount } from '../../domain/models/payment-account';
import type { ReceiptAttachment } from '../../domain/models/receipt';
import type { SavingsGoal } from '../../domain/models/savings-goal';
import type { AppSettings, RecurringTemplate } from '../../domain/models/settings';

export type SyncEntityType =
  | 'group'
  | 'category'
  | 'expense'
  | 'income'
  | 'income_pocket'
  | 'savings_goal'
  | 'order'
  | 'order_payment'
  | 'budget'
  | 'recurring_template'
  | 'payment_account'
  | 'receipt_meta';

export interface SyncTombstone {
  key: string;
  entityType: SyncEntityType;
  entityId: string;
  deletedAt: string;
}

export class AppDatabase extends Dexie {
  groups!: Table<ExpenseGroup, string>;
  categories!: Table<Category, string>;
  expenses!: Table<Expense, string>;
  allocations!: Table<ExpenseAllocation, string>;
  incomes!: Table<Income, string>;
  incomePockets!: Table<IncomePocket, string>;
  savingsGoals!: Table<SavingsGoal, string>;
  paymentAccounts!: Table<PaymentAccount, string>;
  orders!: Table<Order, string>;
  orderPayments!: Table<OrderPayment, string>;
  receipts!: Table<ReceiptAttachment, string>;
  budgets!: Table<Budget, string>;
  recurringTemplates!: Table<RecurringTemplate, string>;
  settings!: Table<AppSettings, string>;
  syncTombstones!: Table<SyncTombstone, string>;

  constructor(name = 'control-gastos-qg') {
    super(name);
    this.version(1).stores({
      groups: 'id, groupKind, isArchived, isDefault, name',
      categories: 'id, slug, scope, isArchived, sortOrder',
      expenses: 'id, occurredOn, paymentMethod, receiptId, createdAt, *tags',
      allocations: 'id, expenseId, groupId, categoryId, orderId, [groupId+categoryId]',
      orders: 'id, externalId, origin, groupId, status, orderedOn, deliveryOn, customerName, createdAt',
      orderPayments: 'id, orderId, paidOn, paymentMethod, status, receiptId',
      receipts: 'id, createdAt',
      budgets: 'id, targetType, targetId, isActive',
      recurringTemplates: 'id, nextDueOn, isActive',
      settings: 'id',
    });

    this.version(2).stores({
      syncTombstones: 'key, entityType, deletedAt',
    });

    this.version(3).stores({
      incomes: 'id, occurredOn, groupId, sourceTag, savingsGoalId, createdAt',
      savingsGoals: 'id, groupId, isArchived, createdAt',
    });

    this.version(4).stores({
      paymentAccounts: 'id, baseMethod, isArchived, sortOrder',
    });

    this.version(5).stores({
      incomePockets: 'id, kind, isArchived, sortOrder',
    });
  }
}

export async function recordSyncTombstone(
  database: AppDatabase,
  entityType: SyncEntityType,
  entityId: string,
): Promise<void> {
  const deletedAt = new Date().toISOString();
  await database.syncTombstones.put({
    key: `${entityType}:${entityId}`,
    entityType,
    entityId,
    deletedAt,
  });
}

export function createDatabase(name = 'control-gastos-qg'): AppDatabase {
  return new AppDatabase(name);
}

export const db = createDatabase();
