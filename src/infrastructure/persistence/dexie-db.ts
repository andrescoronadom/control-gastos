import Dexie, { type Table } from 'dexie';
import type { Budget } from '../../domain/models/budget';
import type { Category } from '../../domain/models/category';
import type { Expense, ExpenseAllocation } from '../../domain/models/expense';
import type { ExpenseGroup } from '../../domain/models/group';
import type { Order, OrderPayment } from '../../domain/models/order';
import type { ReceiptAttachment } from '../../domain/models/receipt';
import type { AppSettings, RecurringTemplate } from '../../domain/models/settings';

export class AppDatabase extends Dexie {
  groups!: Table<ExpenseGroup, string>;
  categories!: Table<Category, string>;
  expenses!: Table<Expense, string>;
  allocations!: Table<ExpenseAllocation, string>;
  orders!: Table<Order, string>;
  orderPayments!: Table<OrderPayment, string>;
  receipts!: Table<ReceiptAttachment, string>;
  budgets!: Table<Budget, string>;
  recurringTemplates!: Table<RecurringTemplate, string>;
  settings!: Table<AppSettings, string>;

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
  }
}

export function createDatabase(name = 'control-gastos-qg'): AppDatabase {
  return new AppDatabase(name);
}

export const db = createDatabase();
