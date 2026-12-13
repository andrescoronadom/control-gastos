import type { Expense } from '../../domain/models/expense';
import type { RecurringTemplate } from '../../domain/models/settings';
import type {
  ICategoryRepository,
  IGroupRepository,
  IRecurringRepository,
  ISettingsRepository,
} from '../../domain/ports/repositories';
import { createId } from '../../domain/services/id';
import { todayYmd } from '../../domain/services/period';
import { advanceRecurringDate } from '../../domain/services/recurring-schedule';
import { DomainValidationError } from '../errors';
import {
  createExpense,
  type ExpenseServiceRepos,
} from '../expenses/expense-service';
import {
  recurringTemplateInputSchema,
  type RecurringTemplateInput,
  zodErrorsToFieldMap,
} from './schemas';

export interface RecurringServiceRepos {
  recurring: IRecurringRepository;
  groups: IGroupRepository;
  categories: ICategoryRepository;
  settings: ISettingsRepository;
}

function parseRecurringInput(input: RecurringTemplateInput) {
  const parsed = recurringTemplateInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorsToFieldMap(parsed.error);
    const firstMsg =
      Object.values(fieldErrors)[0] ?? 'Revisa los datos de la plantilla.';
    throw new DomainValidationError(firstMsg, fieldErrors);
  }
  return parsed.data;
}

async function assertGroupAndCategoryExist(
  repos: Pick<RecurringServiceRepos, 'groups' | 'categories'>,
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

export async function createRecurringTemplate(
  repos: RecurringServiceRepos,
  input: RecurringTemplateInput,
): Promise<RecurringTemplate> {
  const data = parseRecurringInput(input);
  await assertGroupAndCategoryExist(repos, data.groupId, data.categoryId);
  const settings = await repos.settings.get();

  const template: RecurringTemplate = {
    id: createId(),
    title: data.title,
    merchant: data.merchant,
    amountMinor: data.amountMinor,
    currency: settings.baseCurrency,
    groupId: data.groupId,
    categoryId: data.categoryId,
    paymentMethod: data.paymentMethod,
    frequency: data.frequency,
    nextDueOn: data.nextDueOn,
    isActive: data.isActive,
  };

  await repos.recurring.save(template);
  return template;
}

export async function updateRecurringTemplate(
  repos: RecurringServiceRepos,
  id: string,
  input: RecurringTemplateInput,
): Promise<RecurringTemplate> {
  const current = await repos.recurring.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró la plantilla recurrente.');
  }

  const data = parseRecurringInput(input);
  await assertGroupAndCategoryExist(repos, data.groupId, data.categoryId);

  const updated: RecurringTemplate = {
    ...current,
    title: data.title,
    merchant: data.merchant,
    amountMinor: data.amountMinor,
    groupId: data.groupId,
    categoryId: data.categoryId,
    paymentMethod: data.paymentMethod,
    frequency: data.frequency,
    nextDueOn: data.nextDueOn,
    isActive: data.isActive,
  };

  await repos.recurring.save(updated);
  return updated;
}

export async function deleteRecurringTemplate(
  repos: Pick<RecurringServiceRepos, 'recurring'>,
  id: string,
): Promise<void> {
  const current = await repos.recurring.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró la plantilla recurrente.');
  }
  await repos.recurring.delete(id);
}

/**
 * Confirma en un toque una plantilla recurrente: crea el Expense real (source='recurring')
 * y avanza la fecha `nextDueOn` según su frecuencia.
 */
export async function confirmRecurringExpense(
  repos: ExpenseServiceRepos & { recurring: IRecurringRepository },
  templateId: string,
  options: {
    amountMinor?: number;
    occurredOn?: string;
    today?: string;
  } = {},
): Promise<{ expense: Expense; template: RecurringTemplate }> {
  const template = await repos.recurring.getById(templateId);
  if (!template) {
    throw new DomainValidationError('No se encontró la plantilla recurrente.');
  }

  const today = options.today ?? todayYmd();
  const occurredOn = options.occurredOn ?? today;

  const expense = await createExpense(
    repos,
    {
      amountMinor: options.amountMinor ?? template.amountMinor,
      occurredOn,
      merchant: template.merchant,
      note: `Gasto recurrente: ${template.title}`,
      paymentMethod: template.paymentMethod,
      groupId: template.groupId,
      categoryId: template.categoryId,
    },
    {
      allowDuplicate: true,
      today,
      source: 'recurring',
    },
  );

  const updatedTemplate: RecurringTemplate = {
    ...template,
    nextDueOn: advanceRecurringDate(template.nextDueOn, template.frequency),
  };

  await repos.recurring.save(updatedTemplate);
  return { expense, template: updatedTemplate };
}
