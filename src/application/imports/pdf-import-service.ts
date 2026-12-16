import type { Expense } from '../../domain/models/expense';
import type {
  ICategoryRepository,
  IExpenseRepository,
  IGroupRepository,
  IIncomeRepository,
  ISettingsRepository,
} from '../../domain/ports/repositories';
import type {
  IPdfStatementExtractor,
  PdfImportExtraction,
  PdfParsedMovement,
} from '../../domain/ports/pdf-importer';
import { findPossibleDuplicates } from '../../domain/services/duplicate-detector';
import { addDaysYmd, todayYmd } from '../../domain/services/period';
import { DomainValidationError } from '../errors';
import { createExpense } from '../expenses/expense-service';
import { createIncome } from '../incomes/income-service';

export interface PdfImportServiceRepos {
  expenses: IExpenseRepository;
  incomes: IIncomeRepository;
  groups: IGroupRepository;
  categories: ICategoryRepository;
  settings: ISettingsRepository;
}

export interface PdfImportReviewRow extends PdfParsedMovement {
  selected: boolean;
  groupId: string;
  categoryId: string;
}

export interface PdfImportAnalysis {
  extraction: PdfImportExtraction;
  rows: PdfImportReviewRow[];
}

export interface PdfBatchImportSummary {
  importedExpenses: number;
  importedIncomes: number;
  totalAmountMinor: number;
}

export async function analyzePdfStatement(
  file: File,
  repos: PdfImportServiceRepos,
  extractor: IPdfStatementExtractor,
): Promise<PdfImportAnalysis> {
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    throw new DomainValidationError('Selecciona un archivo en formato PDF.');
  }

  const [extraction, allCategories, settings] = await Promise.all([
    extractor.extract(file),
    repos.categories.listAll(),
    repos.settings.get(),
  ]);

  const categories = allCategories.filter((c) => !c.isArchived);
  const dates = extraction.movements
    .map((m) => m.occurredOn)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const minDate = dates[0] ? addDaysYmd(dates[0], -2) : todayYmd();
  const maxDate = dates[dates.length - 1]
    ? addDaysYmd(dates[dates.length - 1], 2)
    : todayYmd();
  const existingExpenses =
    dates.length > 0
      ? await repos.expenses.listByDateRange(minDate, maxDate)
      : [];

  const fallbackCategoryId =
    categories.find((c) => c.slug === 'otros')?.id ?? categories[0]?.id ?? '';
  const defaultGroupId = settings.defaultGroupId;

  const resolveCategoryId = (hint?: string): string => {
    if (!hint) return fallbackCategoryId;
    const found = categories.find((c) => c.id === hint || c.slug === hint);
    return found?.id ?? fallbackCategoryId;
  };

  const rows: PdfImportReviewRow[] = extraction.movements.map((mov) => {
    const possibleDups =
      mov.kind === 'expense'
        ? findPossibleDuplicates<Expense>(
            {
              totalAmountMinor: mov.amountMinor,
              occurredOn: mov.occurredOn,
              merchant: mov.description,
            },
            existingExpenses,
          )
        : [];

    const isPossibleDuplicate = possibleDups.length > 0;
    return {
      ...mov,
      isPossibleDuplicate,
      selected: !isPossibleDuplicate,
      groupId: defaultGroupId,
      categoryId: resolveCategoryId(mov.suggestedCategoryId),
    };
  });

  return { extraction, rows };
}

export async function commitPdfImportBatch(
  repos: PdfImportServiceRepos,
  rows: ReadonlyArray<PdfImportReviewRow>,
  options: { today?: string } = {},
): Promise<PdfBatchImportSummary> {
  const today = options.today ?? todayYmd();
  const selectedRows = rows.filter((r) => r.selected);

  if (selectedRows.length === 0) {
    throw new DomainValidationError(
      'Marca al menos un movimiento para importar.',
    );
  }

  const settings = await repos.settings.get();

  let importedExpenses = 0;
  let importedIncomes = 0;
  let totalAmountMinor = 0;

  for (const row of selectedRows) {
    const safeDate = row.occurredOn > today ? today : row.occurredOn;

    if (row.kind === 'income') {
      await createIncome(
        repos,
        {
          amountMinor: row.amountMinor,
          currency: settings.baseCurrency,
          occurredOn: safeDate,
          title: row.description.trim() || 'Ingreso PDF',
          paymentMethod: row.paymentMethod ?? 'transfer',
          note: 'Importado desde PDF',
        },
        { today },
      );
      importedIncomes += 1;
      totalAmountMinor += row.amountMinor;
    } else {
      await createExpense(
        repos,
        {
          amountMinor: row.amountMinor,
          taxAmountMinor: row.taxAmountMinor,
          occurredOn: safeDate,
          merchant: row.description.trim() || 'Movimiento PDF',
          paymentMethod: row.paymentMethod ?? 'credit_card',
          groupId: row.groupId,
          categoryId: row.categoryId,
          note: 'Importado desde PDF',
        },
        {
          today,
          source: 'pdf_import',
          allowDuplicate: true,
        },
      );
      importedExpenses += 1;
      totalAmountMinor += row.amountMinor;
    }
  }

  return {
    importedExpenses,
    importedIncomes,
    totalAmountMinor,
  };
}
