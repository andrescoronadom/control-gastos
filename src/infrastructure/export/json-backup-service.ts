import { z } from 'zod';
import { DomainValidationError } from '../../application/errors';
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
import type { AppDatabase } from '../persistence/dexie-db';
import { DEFAULT_SETTINGS } from '../persistence/seeds';

export const BACKUP_SCHEMA_VERSION = 2 as const;

const currencySchema = z.enum(['COP', 'USD', 'MXN', 'EUR']);
const paymentMethodSchema = z.enum([
  'cash',
  'debit_card',
  'credit_card',
  'transfer',
  'other',
]);

const groupSchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  groupKind: z.enum(['personal', 'business', 'event']),
  description: z.string().optional(),
  color: z.string(),
  icon: z.string(),
  startsOn: z.string().optional(),
  endsOn: z.string().optional(),
  isDefault: z.boolean().optional(),
  isArchived: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const categorySchema = z.object({
  id: z.string(),
  name: z.string(),
  slug: z.string(),
  scope: z.enum(['personal', 'business', 'both']),
  color: z.string(),
  icon: z.string(),
  sortOrder: z.number(),
  isSystem: z.boolean(),
  isArchived: z.boolean(),
  createdAt: z.string(),
});

const allocationSchema = z.object({
  id: z.string(),
  expenseId: z.string(),
  groupId: z.string(),
  categoryId: z.string(),
  orderId: z.string().optional(),
  amountMinor: z.number().int(),
  memo: z.string().optional(),
});

const expenseItemSchema = z.object({
  description: z.string(),
  quantity: z.number().optional(),
  unitPriceMinor: z.number().optional(),
  totalPriceMinor: z.number(),
});

const expenseSchema = z.object({
  id: z.string(),
  totalAmountMinor: z.number().int(),
  taxAmountMinor: z.number().int().optional(),
  currency: currencySchema,
  exchangeRateToBase: z.number().optional(),
  baseAmountMinor: z.number().int(),
  occurredOn: z.string(),
  merchant: z.string(),
  note: z.string().optional(),
  paymentMethod: paymentMethodSchema,
  paymentAccountId: z.string().optional(),
  incomePocketId: z.string().optional(),
  source: z.enum([
    'manual',
    'ocr_gemini',
    'ocr_tesseract',
    'recurring',
    'voice_nl',
    'text_nl',
    'pdf_import',
    'csv_import',
  ]),
  receiptId: z.string().optional(),
  items: z.array(expenseItemSchema).optional(),
  tags: z.array(z.string()),
  allocations: z.array(allocationSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const orderItemSchema = z.object({
  description: z.string(),
  quantity: z.number(),
  unitPriceMinor: z.number().int(),
  totalPriceMinor: z.number().int(),
  productId: z.string().optional(),
});

const orderSchema = z.object({
  id: z.string(),
  externalId: z.string().optional(),
  origin: z.enum(['web_sheet', 'manual']),
  orderNumber: z.string(),
  customerName: z.string(),
  customerPhone: z.string().optional(),
  groupId: z.string(),
  items: z.array(orderItemSchema),
  subtotalMinor: z.number().int(),
  deliveryFeeMinor: z.number().int(),
  discountMinor: z.number().int(),
  totalAmountMinor: z.number().int(),
  currency: currencySchema,
  orderedOn: z.string(),
  deliveryOn: z.string().optional(),
  deliverySlot: z.enum(['Mañana', 'Tarde']).optional(),
  deliveryMethod: z
    .enum(['Domicilio', 'Recoger en tienda', 'Recoger en Envigado'])
    .optional(),
  deliveryAddress: z.string().optional(),
  externalTaskUrl: z.string().optional(),
  externalStatusRaw: z.string().optional(),
  lastSyncedAt: z.string().optional(),
  status: z.enum(['pending', 'in_progress', 'delivered', 'cancelled']),
  notes: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const orderPaymentSchema = z.object({
  id: z.string(),
  orderId: z.string(),
  amountMinor: z.number().int(),
  deliveryFeeMinor: z.number().int().nonnegative().optional(),
  discountMinor: z.number().int().nonnegative().optional(),
  currency: currencySchema,
  paidOn: z.string(),
  paymentMethod: paymentMethodSchema,
  status: z.enum(['confirmed', 'refunded']),
  reference: z.string().optional(),
  note: z.string().optional(),
  receiptId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});

const budgetSchema = z.object({
  id: z.string(),
  name: z.string(),
  targetType: z.enum(['group', 'category']),
  targetId: z.string(),
  periodType: z.enum(['monthly', 'custom_range']),
  startsOn: z.string().optional(),
  endsOn: z.string().optional(),
  limitAmountMinor: z.number().int(),
  warnThresholdPct: z.number(),
  isActive: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const recurringSchema = z.object({
  id: z.string(),
  kind: z.enum(['expense', 'income']).optional(),
  title: z.string(),
  amountMinor: z.number().int(),
  currency: currencySchema,
  groupId: z.string(),
  categoryId: z.string(),
  paymentMethod: paymentMethodSchema,
  merchant: z.string(),
  sourceTag: z.string().optional(),
  savedPct: z.number().optional(),
  frequency: z.enum(['weekly', 'biweekly', 'monthly', 'yearly']),
  nextDueOn: z.string(),
  isActive: z.boolean(),
});

const incomeSchema = z.object({
  id: z.string(),
  amountMinor: z.number().int(),
  currency: currencySchema,
  exchangeRateToBase: z.number().optional(),
  baseAmountMinor: z.number().int(),
  savedAmountMinor: z.number().int(),
  savedPct: z.number().optional(),
  savingsGoalId: z.string().optional(),
  occurredOn: z.string(),
  title: z.string(),
  sourceTag: z.string().optional(),
  groupId: z.string().optional(),
  incomePocketId: z.string().optional(),
  paymentMethod: paymentMethodSchema,
  paymentAccountId: z.string().optional(),
  includeInPnl: z.boolean().optional(),
  orderId: z.string().optional(),
  orderPaymentId: z.string().optional(),
  note: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const incomePocketSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  kind: z.enum(['personal', 'business', 'savings', 'other']),
  color: z.string(),
  icon: z.string(),
  isDefault: z.boolean(),
  isArchived: z.boolean(),
  sortOrder: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const savingsGoalSchema = z.object({
  id: z.string(),
  name: z.string(),
  targetAmountMinor: z.number().int(),
  manualContributedMinor: z.number().int().optional(),
  groupId: z.string().optional(),
  targetOn: z.string().optional(),
  color: z.string(),
  icon: z.string(),
  isArchived: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const paymentAccountSchema = z.object({
  id: z.string(),
  name: z.string(),
  baseMethod: paymentMethodSchema,
  supportsInstallments: z.boolean(),
  closingDay: z.number().int().optional(),
  dueDay: z.number().int().optional(),
  icon: z.string(),
  color: z.string(),
  sortOrder: z.number(),
  isSystem: z.boolean(),
  isArchived: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const serializedReceiptSchema = z.object({
  id: z.string(),
  mimeType: z.enum(['image/webp', 'image/jpeg']),
  sizeBytes: z.number().int(),
  width: z.number().int(),
  height: z.number().int(),
  imageBase64: z.string(),
  rawOcrText: z.string().optional(),
  ocrEngine: z.enum(['gemini', 'tesseract', 'none']),
  createdAt: z.string(),
});

const settingsSchema = z.object({
  id: z.literal('singleton'),
  baseCurrency: currencySchema,
  defaultGroupId: z.string(),
  ocrProvider: z.enum(['gemini', 'tesseract', 'manual_only']),
  geminiApiKey: z.string().optional(),
  geminiProxyUrl: z.string().optional(),
  sheetsWebAppUrl: z.string().optional(),
  sheetsApiToken: z.string().optional(),
  sheetsWriteBackEnabled: z.boolean(),
  lastOrdersSyncAt: z.string().optional(),
  lastBackupAt: z.string().optional(),
  supabaseUrl: z.string().optional(),
  supabaseAnonKey: z.string().optional(),
  lastCloudSyncAt: z.string().optional(),
  displayName: z.string().optional(),
  pinnedCategoryIds: z.array(z.string()).optional(),
  privacyModeEnabled: z.boolean().optional(),
  homeDisplayMode: z.enum(['both', 'expenses_only', 'incomes_only']).optional(),
  themeMode: z.enum(['light', 'dark', 'system']).optional(),
  monthStartDay: z.number().int().optional(),
  remindersEnabled: z.boolean().optional(),
  savedTags: z.array(z.string()).optional(),
});

export const backupPayloadSchema = z.object({
  version: z.union([z.literal(1), z.literal(2)]),
  exportedAt: z.string(),
  includeReceipts: z.boolean(),
  groups: z.array(groupSchema),
  categories: z.array(categorySchema),
  expenses: z.array(expenseSchema),
  allocations: z.array(allocationSchema),
  incomes: z.array(incomeSchema).default([]),
  incomePockets: z.array(incomePocketSchema).default([]),
  savingsGoals: z.array(savingsGoalSchema).default([]),
  paymentAccounts: z.array(paymentAccountSchema).default([]),
  orders: z.array(orderSchema),
  orderPayments: z.array(orderPaymentSchema),
  budgets: z.array(budgetSchema),
  recurringTemplates: z.array(recurringSchema),
  receipts: z.array(serializedReceiptSchema),
  settings: settingsSchema.nullable(),
});

export type BackupPayload = z.infer<typeof backupPayloadSchema>;

export interface RestoreSummary {
  groups: number;
  categories: number;
  expenses: number;
  incomes: number;
  incomePockets: number;
  savingsGoals: number;
  paymentAccounts: number;
  orders: number;
  orderPayments: number;
  budgets: number;
  recurringTemplates: number;
  receipts: number;
}

async function readBlobAsBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return blob.arrayBuffer();
  }
  return new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('Error leyendo archivo Blob.'));
    reader.readAsArrayBuffer(blob);
  });
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await readBlobAsBuffer(blob);
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBlob(
  base64: string,
  mimeType: 'image/webp' | 'image/jpeg',
): Blob {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function exportJsonBackup(
  database: AppDatabase,
  options: { includeReceipts?: boolean } = {},
): Promise<BackupPayload> {
  const includeReceipts = Boolean(options.includeReceipts);
  const exportedAt = new Date().toISOString();

  const [
    groups,
    categories,
    expenses,
    allocations,
    incomes,
    incomePockets,
    savingsGoals,
    paymentAccounts,
    orders,
    orderPayments,
    budgets,
    recurringTemplates,
    receiptRows,
    settingsRow,
  ] = await Promise.all([
    database.groups.toArray(),
    database.categories.toArray(),
    database.expenses.toArray(),
    database.allocations.toArray(),
    database.incomes.toArray(),
    database.incomePockets.toArray(),
    database.savingsGoals.toArray(),
    database.paymentAccounts.toArray(),
    database.orders.toArray(),
    database.orderPayments.toArray(),
    database.budgets.toArray(),
    database.recurringTemplates.toArray(),
    includeReceipts ? database.receipts.toArray() : Promise.resolve([]),
    database.settings.get('singleton'),
  ]);

  const serializedReceipts = await Promise.all(
    receiptRows.map(async (r) => ({
      id: r.id,
      mimeType: r.mimeType,
      sizeBytes: r.sizeBytes,
      width: r.width,
      height: r.height,
      imageBase64: await blobToBase64(r.imageBlob),
      rawOcrText: r.rawOcrText,
      ocrEngine: r.ocrEngine,
      createdAt: r.createdAt,
    })),
  );

  const nextSettings: AppSettings = {
    ...(settingsRow ?? DEFAULT_SETTINGS),
    lastBackupAt: exportedAt,
  };
  await database.settings.put(nextSettings);

  return {
    version: BACKUP_SCHEMA_VERSION,
    exportedAt,
    includeReceipts,
    groups,
    categories,
    expenses,
    allocations,
    incomes,
    incomePockets,
    savingsGoals,
    paymentAccounts,
    orders,
    orderPayments,
    budgets,
    recurringTemplates,
    receipts: serializedReceipts,
    settings: nextSettings,
  };
}

export function parseBackupJson(rawJson: string): BackupPayload {
  let decoded: unknown;
  try {
    decoded = JSON.parse(rawJson);
  } catch {
    throw new DomainValidationError(
      'El archivo seleccionado no tiene formato JSON válido.',
    );
  }

  const parsed = backupPayloadSchema.safeParse(decoded);
  if (!parsed.success) {
    throw new DomainValidationError(
      'El archivo de respaldo no corresponde al esquema válido de la aplicación.',
    );
  }
  return parsed.data;
}

export async function importJsonBackup(
  database: AppDatabase,
  rawJson: string,
): Promise<RestoreSummary> {
  const payload = parseBackupJson(rawJson);

  const receipts: ReceiptAttachment[] = payload.receipts.map((r) => ({
    id: r.id,
    mimeType: r.mimeType,
    sizeBytes: r.sizeBytes,
    width: r.width,
    height: r.height,
    imageBlob: base64ToBlob(r.imageBase64, r.mimeType),
    rawOcrText: r.rawOcrText,
    ocrEngine: r.ocrEngine,
    createdAt: r.createdAt,
  }));

  const tables = [
    database.groups,
    database.categories,
    database.expenses,
    database.allocations,
    database.incomes,
    database.incomePockets,
    database.savingsGoals,
    database.paymentAccounts,
    database.orders,
    database.orderPayments,
    database.budgets,
    database.recurringTemplates,
    database.receipts,
    database.settings,
  ];

  await database.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()));

    if (payload.groups.length > 0) {
      await database.groups.bulkPut(payload.groups as ExpenseGroup[]);
    }
    if (payload.categories.length > 0) {
      await database.categories.bulkPut(payload.categories as Category[]);
    }
    if (payload.expenses.length > 0) {
      await database.expenses.bulkPut(payload.expenses as Expense[]);
    }
    if (payload.allocations.length > 0) {
      await database.allocations.bulkPut(
        payload.allocations as ExpenseAllocation[],
      );
    }
    if (payload.incomes.length > 0) {
      await database.incomes.bulkPut(payload.incomes as Income[]);
    }
    if (payload.incomePockets.length > 0) {
      await database.incomePockets.bulkPut(
        payload.incomePockets as IncomePocket[],
      );
    }
    if (payload.savingsGoals.length > 0) {
      await database.savingsGoals.bulkPut(payload.savingsGoals as SavingsGoal[]);
    }
    if (payload.paymentAccounts.length > 0) {
      await database.paymentAccounts.bulkPut(
        payload.paymentAccounts as PaymentAccount[],
      );
    }
    if (payload.orders.length > 0) {
      await database.orders.bulkPut(payload.orders as Order[]);
    }
    if (payload.orderPayments.length > 0) {
      await database.orderPayments.bulkPut(
        payload.orderPayments as OrderPayment[],
      );
    }
    if (payload.budgets.length > 0) {
      await database.budgets.bulkPut(payload.budgets as Budget[]);
    }
    if (payload.recurringTemplates.length > 0) {
      await database.recurringTemplates.bulkPut(
        payload.recurringTemplates as RecurringTemplate[],
      );
    }
    if (receipts.length > 0) {
      await database.receipts.bulkPut(receipts);
    }
    await database.settings.put(
      (payload.settings as AppSettings | null) ?? DEFAULT_SETTINGS,
    );
  });

  return {
    groups: payload.groups.length,
    categories: payload.categories.length,
    expenses: payload.expenses.length,
    incomes: payload.incomes.length,
    incomePockets: payload.incomePockets.length,
    savingsGoals: payload.savingsGoals.length,
    paymentAccounts: payload.paymentAccounts.length,
    orders: payload.orders.length,
    orderPayments: payload.orderPayments.length,
    budgets: payload.budgets.length,
    recurringTemplates: payload.recurringTemplates.length,
    receipts: receipts.length,
  };
}
