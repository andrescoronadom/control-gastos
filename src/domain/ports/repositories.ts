import type { Category } from '../models/category';
import type { Expense } from '../models/expense';
import type { ExpenseGroup } from '../models/group';
import type { ReceiptAttachment } from '../models/receipt';
import type { AppSettings } from '../models/settings';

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
