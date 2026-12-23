import type { Budget } from '../models/budget';
import type { Category } from '../models/category';
import type { OrderPaymentRecordStatus } from '../models/common';
import type { Expense, ExpenseAllocation } from '../models/expense';
import type { ExpenseGroup } from '../models/group';
import type { Income } from '../models/income';
import type { IncomePocket } from '../models/income-pocket';
import type { Order, OrderPayment } from '../models/order';
import type { PaymentAccount } from '../models/payment-account';
import type { ReceiptAttachment } from '../models/receipt';
import type { SavingsGoal } from '../models/savings-goal';
import type { AppSettings, RecurringTemplate } from '../models/settings';

export interface IExpenseRepository {
  getById(id: string): Promise<Expense | undefined>;
  listByDateRange(start: string, end: string): Promise<Expense[]>;
  listRecent(limit: number): Promise<Expense[]>;
  save(expense: Expense): Promise<void>;
  saveWithReceipt(expense: Expense, receipt: ReceiptAttachment): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface IReceiptRepository {
  getById(id: string): Promise<ReceiptAttachment | undefined>;
  save(receipt: ReceiptAttachment): Promise<void>;
  delete(id: string): Promise<void>;
  listMeta(): Promise<Array<{ id: string; sizeBytes: number }>>;
}

export interface IOrderRepository {
  listAll(): Promise<Order[]>;
  getById(id: string): Promise<Order | undefined>;
  getByExternalId(externalId: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
  saveMany?(orders: Order[]): Promise<void>;
  delete(id: string): Promise<void>;
  listPaymentsByOrder(orderId: string): Promise<OrderPayment[]>;
  listAllPayments(): Promise<OrderPayment[]>;
  getPaymentById(paymentId: string): Promise<OrderPayment | undefined>;
  savePayment(payment: OrderPayment, receipt?: ReceiptAttachment): Promise<void>;
  updatePaymentStatus(
    paymentId: string,
    status: OrderPaymentRecordStatus,
  ): Promise<void>;
  listDirectAllocationsByOrder(orderId: string): Promise<ExpenseAllocation[]>;
  getNextManualOrderNumber(): Promise<string>;
}

export interface IGroupRepository {
  listAll(): Promise<ExpenseGroup[]>;
  getById(id: string): Promise<ExpenseGroup | undefined>;
  add(group: ExpenseGroup): Promise<void>;
  put(group: ExpenseGroup): Promise<void>;
  delete(id: string): Promise<void>;
  countUsage(id: string): Promise<number>;
}

export interface ICategoryRepository {
  listAll(): Promise<Category[]>;
  getById(id: string): Promise<Category | undefined>;
  add(category: Category): Promise<void>;
  put(category: Category): Promise<void>;
  delete(id: string): Promise<void>;
  countUsage(id: string): Promise<number>;
}

export interface ISettingsRepository {
  get(): Promise<AppSettings>;
  update(patch: Partial<Omit<AppSettings, 'id'>>): Promise<AppSettings>;
}

export interface IBudgetRepository {
  listAll(): Promise<Budget[]>;
  listActive(): Promise<Budget[]>;
  getById(id: string): Promise<Budget | undefined>;
  save(budget: Budget): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface IRecurringRepository {
  listAll(): Promise<RecurringTemplate[]>;
  getById(id: string): Promise<RecurringTemplate | undefined>;
  save(template: RecurringTemplate): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface IIncomeRepository {
  getById(id: string): Promise<Income | undefined>;
  listAll(): Promise<Income[]>;
  listByDateRange(start: string, end: string): Promise<Income[]>;
  save(income: Income): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface IIncomePocketRepository {
  listAll(): Promise<IncomePocket[]>;
  getById(id: string): Promise<IncomePocket | undefined>;
  save(pocket: IncomePocket): Promise<void>;
  delete(id: string): Promise<void>;
  countUsage(pocketId: string): Promise<number>;
}

export interface ISavingsGoalRepository {
  listAll(): Promise<SavingsGoal[]>;
  getById(id: string): Promise<SavingsGoal | undefined>;
  save(goal: SavingsGoal): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface IPaymentAccountRepository {
  listAll(): Promise<PaymentAccount[]>;
  getById(id: string): Promise<PaymentAccount | undefined>;
  save(account: PaymentAccount): Promise<void>;
  delete(id: string): Promise<void>;
  countUsage(accountId: string, baseMethod?: PaymentAccount['baseMethod']): Promise<number>;
}
