import type { ExpenseSource } from '../../domain/models/common';
import type {
  Expense,
  ExpenseAllocation,
  ExpenseItemLine,
} from '../../domain/models/expense';
import type { ReceiptAttachment } from '../../domain/models/receipt';
import type { CompressedImage } from '../../domain/ports/media';
import type {
  ICategoryRepository,
  IExpenseRepository,
  IGroupRepository,
  IIncomePocketRepository,
  ISettingsRepository,
} from '../../domain/ports/repositories';
import { findPossibleDuplicates } from '../../domain/services/duplicate-detector';
import { createId } from '../../domain/services/id';
import { addDaysYmd, todayYmd } from '../../domain/services/period';
import { validateAllocations } from '../../domain/services/split-validator';
import { DomainValidationError } from '../errors';
import { zodErrorsToFieldMap } from '../management/schemas';
import { DuplicateExpenseError } from './errors';
import { expenseInputSchema, type ExpenseInput } from './schemas';

export interface ExpenseServiceRepos {
  expenses: IExpenseRepository;
  groups: IGroupRepository;
  categories: ICategoryRepository;
  settings: ISettingsRepository;
  incomePockets?: IIncomePocketRepository;
}

export interface SaveExpenseOptions {
  allowDuplicate?: boolean;
  today?: string;
  source?: ExpenseSource;
  items?: ExpenseItemLine[];
  receipt?: {
    compressed: CompressedImage;
    rawOcrText?: string;
    ocrEngine: 'gemini' | 'tesseract' | 'none';
  };
}

function parseExpenseInput(input: ExpenseInput) {
  const parsed = expenseInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorsToFieldMap(parsed.error);
    const firstMsg =
      Object.values(fieldErrors)[0] ?? 'Revisa los datos del gasto.';
    throw new DomainValidationError(firstMsg, fieldErrors);
  }
  return parsed.data;
}

async function assertValidReferences(
  repos: ExpenseServiceRepos,
  groupId: string,
  categoryId: string,
): Promise<void> {
  const [group, category] = await Promise.all([
    repos.groups.getById(groupId),
    repos.categories.getById(categoryId),
  ]);

  if (!group || group.isArchived) {
    throw new DomainValidationError('Elige un grupo válido y activo.', {
      groupId: 'Elige un grupo válido y activo.',
    });
  }

  if (!category || category.isArchived) {
    throw new DomainValidationError('Elige una categoría válida y activa.', {
      categoryId: 'Elige una categoría válida y activa.',
    });
  }
}

function assertNotFutureDate(occurredOn: string, today: string): void {
  if (occurredOn > today) {
    throw new DomainValidationError('La fecha no puede ser futura.', {
      occurredOn: 'La fecha no puede ser futura.',
    });
  }
}

async function buildAndValidateAllocations(
  repos: ExpenseServiceRepos,
  expenseId: string,
  data: ReturnType<typeof parseExpenseInput>,
): Promise<ExpenseAllocation[]> {
  const sourceLines =
    data.allocations && data.allocations.length > 0
      ? data.allocations
      : [
          {
            groupId: data.groupId,
            categoryId: data.categoryId,
            orderId: data.orderId,
            amountMinor: data.amountMinor,
            memo: undefined,
          },
        ];

  const uniquePairs = Array.from(
    new Map(
      sourceLines.map((line) => [
        `${line.groupId}:${line.categoryId}`,
        { groupId: line.groupId, categoryId: line.categoryId },
      ]),
    ).values(),
  );
  await Promise.all(
    uniquePairs.map((pair) =>
      assertValidReferences(repos, pair.groupId, pair.categoryId),
    ),
  );

  const allocations: ExpenseAllocation[] = sourceLines.map((line) => ({
    id: createId(),
    expenseId,
    groupId: line.groupId,
    categoryId: line.categoryId,
    orderId: line.orderId ?? data.orderId,
    amountMinor: line.amountMinor,
    memo: line.memo,
  }));

  const validation = validateAllocations(data.amountMinor, allocations);
  if (!validation.ok) {
    throw new DomainValidationError(validation.errors[0], {
      allocations: validation.errors[0],
    });
  }

  return allocations;
}

export async function createExpense(
  repos: ExpenseServiceRepos,
  input: ExpenseInput,
  options: SaveExpenseOptions = {},
): Promise<Expense> {
  const data = parseExpenseInput(input);
  const today = options.today ?? todayYmd();
  assertNotFutureDate(data.occurredOn, today);

  const expenseId = createId();
  const allocations = await buildAndValidateAllocations(repos, expenseId, data);

  if (data.incomePocketId && repos.incomePockets) {
    const pocket = await repos.incomePockets.getById(data.incomePocketId);
    if (!pocket || pocket.isArchived) {
      throw new DomainValidationError(
        'Elige una bolsa de ingreso válida y activa.',
        { incomePocketId: 'Elige una bolsa de ingreso válida y activa.' },
      );
    }
  }

  if (!options.allowDuplicate) {
    const windowStart = addDaysYmd(data.occurredOn, -1);
    const windowEnd = addDaysYmd(data.occurredOn, 1);
    const nearby = await repos.expenses.listByDateRange(windowStart, windowEnd);
    const matches = findPossibleDuplicates(
      {
        totalAmountMinor: data.amountMinor,
        occurredOn: data.occurredOn,
        merchant: data.merchant,
      },
      nearby,
    );
    if (matches.length > 0) {
      throw new DuplicateExpenseError(matches);
    }
  }

  const settings = await repos.settings.get();

  const nowIso = new Date().toISOString();
  const receiptRecord: ReceiptAttachment | undefined = options.receipt
    ? {
        id: createId(),
        mimeType: options.receipt.compressed.mimeType,
        sizeBytes: options.receipt.compressed.sizeBytes,
        width: options.receipt.compressed.width,
        height: options.receipt.compressed.height,
        imageBlob: options.receipt.compressed.blob,
        rawOcrText: options.receipt.rawOcrText,
        ocrEngine: options.receipt.ocrEngine,
        createdAt: nowIso,
      }
    : undefined;

  const expense: Expense = {
    id: expenseId,
    totalAmountMinor: data.amountMinor,
    taxAmountMinor: data.taxAmountMinor,
    currency: settings.baseCurrency,
    baseAmountMinor: data.amountMinor,
    occurredOn: data.occurredOn,
    merchant: data.merchant,
    note: data.note,
    paymentMethod: data.paymentMethod,
    incomePocketId: data.incomePocketId,
    source: options.source ?? 'manual',
    receiptId: receiptRecord?.id,
    items: options.items && options.items.length > 0 ? options.items : undefined,
    tags: [],
    allocations,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (receiptRecord) {
    await repos.expenses.saveWithReceipt(expense, receiptRecord);
  } else {
    await repos.expenses.save(expense);
  }
  return expense;
}

export async function updateExpense(
  repos: ExpenseServiceRepos,
  id: string,
  input: ExpenseInput,
  options: SaveExpenseOptions = {},
): Promise<Expense> {
  const existing = await repos.expenses.getById(id);
  if (!existing) {
    throw new DomainValidationError('No se encontró el gasto seleccionado.');
  }

  const data = parseExpenseInput(input);
  const today = options.today ?? todayYmd();
  assertNotFutureDate(data.occurredOn, today);

  const allocations = await buildAndValidateAllocations(repos, existing.id, data);

  if (data.incomePocketId && repos.incomePockets) {
    const pocket = await repos.incomePockets.getById(data.incomePocketId);
    if (!pocket || pocket.isArchived) {
      throw new DomainValidationError(
        'Elige una bolsa de ingreso válida y activa.',
        { incomePocketId: 'Elige una bolsa de ingreso válida y activa.' },
      );
    }
  }

  if (!options.allowDuplicate) {
    const windowStart = addDaysYmd(data.occurredOn, -1);
    const windowEnd = addDaysYmd(data.occurredOn, 1);
    const nearby = (
      await repos.expenses.listByDateRange(windowStart, windowEnd)
    ).filter((item) => item.id !== id);
    const matches = findPossibleDuplicates(
      {
        totalAmountMinor: data.amountMinor,
        occurredOn: data.occurredOn,
        merchant: data.merchant,
      },
      nearby,
    );
    if (matches.length > 0) {
      throw new DuplicateExpenseError(matches);
    }
  }

  const updated: Expense = {
    ...existing,
    totalAmountMinor: data.amountMinor,
    baseAmountMinor: data.amountMinor,
    occurredOn: data.occurredOn,
    merchant: data.merchant,
    note: data.note,
    paymentMethod: data.paymentMethod,
    incomePocketId: data.incomePocketId,
    allocations,
    updatedAt: new Date().toISOString(),
  };

  await repos.expenses.save(updated);
  return updated;
}

export async function deleteExpense(
  repos: Pick<ExpenseServiceRepos, 'expenses'>,
  id: string,
): Promise<void> {
  const existing = await repos.expenses.getById(id);
  if (!existing) {
    throw new DomainValidationError('No se encontró el gasto seleccionado.');
  }
  await repos.expenses.delete(id);
}
