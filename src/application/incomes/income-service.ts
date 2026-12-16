import type { Income } from '../../domain/models/income';
import type { RecurringTemplate } from '../../domain/models/settings';
import type {
  IGroupRepository,
  IIncomePocketRepository,
  IIncomeRepository,
  IRecurringRepository,
  ISettingsRepository,
} from '../../domain/ports/repositories';
import { createId } from '../../domain/services/id';
import { computeSavedPctFromAmount } from '../../domain/services/income-summary';
import { convertToBaseMinor } from '../../domain/services/money';
import { todayYmd } from '../../domain/services/period';
import { advanceRecurringDate } from '../../domain/services/recurring-schedule';
import { DomainValidationError } from '../errors';
import { zodErrorsToFieldMap } from '../management/schemas';
import { incomeInputSchema, type IncomeInput } from './schemas';

export interface IncomeServiceRepos {
  incomes: IIncomeRepository;
  groups: IGroupRepository;
  settings: ISettingsRepository;
  incomePockets?: IIncomePocketRepository;
  recurring?: IRecurringRepository;
}

function parseIncomeInput(input: IncomeInput, today: string) {
  const parsed = incomeInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorsToFieldMap(parsed.error);
    const firstMessage =
      Object.values(fieldErrors)[0] ?? 'Revisa los datos del ingreso.';
    throw new DomainValidationError(firstMessage, fieldErrors);
  }
  if (parsed.data.occurredOn > today) {
    throw new DomainValidationError(
      'La fecha del ingreso no puede ser futura.',
      { occurredOn: 'La fecha del ingreso no puede ser futura.' },
    );
  }
  return parsed.data;
}

export async function createIncome(
  repos: IncomeServiceRepos,
  input: IncomeInput,
  options: { today?: string } = {},
): Promise<{ income: Income; recurringTemplate?: RecurringTemplate }> {
  const today = options.today ?? todayYmd();
  const data = parseIncomeInput(input, today);

  const [group, pocket, settings] = await Promise.all([
    data.groupId ? repos.groups.getById(data.groupId) : Promise.resolve(undefined),
    data.incomePocketId && repos.incomePockets
      ? repos.incomePockets.getById(data.incomePocketId)
      : Promise.resolve(undefined),
    repos.settings.get(),
  ]);

  if (data.groupId && (!group || group.isArchived)) {
    throw new DomainValidationError('Elige un grupo válido y activo.', {
      groupId: 'Elige un grupo válido y activo.',
    });
  }
  if (data.incomePocketId && repos.incomePockets && (!pocket || pocket.isArchived)) {
    throw new DomainValidationError('Elige una bolsa de ingreso válida y activa.', {
      incomePocketId: 'Elige una bolsa de ingreso válida y activa.',
    });
  }

  const currency = data.currency ?? settings.baseCurrency;
  const exchangeRateToBase =
    currency === settings.baseCurrency ? undefined : data.exchangeRateToBase;
  const baseAmountMinor =
    currency === settings.baseCurrency
      ? data.amountMinor
      : convertToBaseMinor(data.amountMinor, exchangeRateToBase ?? 1);

  const savedAmountMinor =
    currency === settings.baseCurrency
      ? data.savedAmountMinor
      : convertToBaseMinor(data.savedAmountMinor, exchangeRateToBase ?? 1);

  const savedPct =
    data.savedAmountMinor > 0
      ? (data.savedPct ??
        computeSavedPctFromAmount(data.amountMinor, data.savedAmountMinor))
      : undefined;

  const nowIso = new Date().toISOString();
  const income: Income = {
    id: createId(),
    amountMinor: data.amountMinor,
    currency,
    exchangeRateToBase,
    baseAmountMinor,
    savedAmountMinor,
    savedPct,
    savingsGoalId: data.savingsGoalId,
    occurredOn: data.occurredOn,
    title: data.title,
    sourceTag: data.sourceTag,
    groupId: data.groupId,
    incomePocketId: data.incomePocketId,
    paymentMethod: data.paymentMethod,
    paymentAccountId: data.paymentAccountId,
    includeInPnl: data.includeInPnl ?? group?.groupKind === 'business',
    note: data.note,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await repos.incomes.save(income);

  let recurringTemplate: RecurringTemplate | undefined;
  if (data.repeatFrequency && repos.recurring) {
    recurringTemplate = {
      id: createId(),
      kind: 'income',
      title: data.title,
      amountMinor: data.amountMinor,
      currency,
      groupId: data.groupId ?? '',
      categoryId: '',
      paymentMethod: data.paymentMethod,
      merchant: data.title,
      sourceTag: data.sourceTag,
      savedPct,
      frequency: data.repeatFrequency,
      nextDueOn: advanceRecurringDate(data.occurredOn, data.repeatFrequency),
      isActive: true,
      updatedAt: nowIso,
    };
    await repos.recurring.save(recurringTemplate);
  }

  return { income, recurringTemplate };
}

export async function updateIncome(
  repos: IncomeServiceRepos,
  id: string,
  input: IncomeInput,
  options: { today?: string } = {},
): Promise<Income> {
  const existing = await repos.incomes.getById(id);
  if (!existing) {
    throw new DomainValidationError('No se encontró el ingreso seleccionado.');
  }

  const today = options.today ?? todayYmd();
  const data = parseIncomeInput(input, today);

  const [group, pocket, settings] = await Promise.all([
    data.groupId ? repos.groups.getById(data.groupId) : Promise.resolve(undefined),
    data.incomePocketId && repos.incomePockets
      ? repos.incomePockets.getById(data.incomePocketId)
      : Promise.resolve(undefined),
    repos.settings.get(),
  ]);

  if (data.groupId && (!group || group.isArchived)) {
    throw new DomainValidationError('Elige un grupo válido y activo.', {
      groupId: 'Elige un grupo válido y activo.',
    });
  }
  if (data.incomePocketId && repos.incomePockets && (!pocket || pocket.isArchived)) {
    throw new DomainValidationError('Elige una bolsa de ingreso válida y activa.', {
      incomePocketId: 'Elige una bolsa de ingreso válida y activa.',
    });
  }

  const currency = data.currency ?? settings.baseCurrency;
  const exchangeRateToBase =
    currency === settings.baseCurrency ? undefined : data.exchangeRateToBase;
  const baseAmountMinor =
    currency === settings.baseCurrency
      ? data.amountMinor
      : convertToBaseMinor(data.amountMinor, exchangeRateToBase ?? 1);
  const savedAmountMinor =
    currency === settings.baseCurrency
      ? data.savedAmountMinor
      : convertToBaseMinor(data.savedAmountMinor, exchangeRateToBase ?? 1);
  const savedPct =
    data.savedAmountMinor > 0
      ? (data.savedPct ??
        computeSavedPctFromAmount(data.amountMinor, data.savedAmountMinor))
      : undefined;

  const updated: Income = {
    ...existing,
    amountMinor: data.amountMinor,
    currency,
    exchangeRateToBase,
    baseAmountMinor,
    savedAmountMinor,
    savedPct,
    savingsGoalId: data.savingsGoalId,
    occurredOn: data.occurredOn,
    title: data.title,
    sourceTag: data.sourceTag,
    groupId: data.groupId,
    incomePocketId: data.incomePocketId,
    paymentMethod: data.paymentMethod,
    paymentAccountId: data.paymentAccountId,
    includeInPnl: data.includeInPnl ?? existing.includeInPnl,
    note: data.note,
    updatedAt: new Date().toISOString(),
  };

  await repos.incomes.save(updated);
  return updated;
}

export async function deleteIncome(
  repos: Pick<IncomeServiceRepos, 'incomes'>,
  id: string,
): Promise<void> {
  const existing = await repos.incomes.getById(id);
  if (!existing) {
    throw new DomainValidationError('No se encontró el ingreso seleccionado.');
  }
  await repos.incomes.delete(id);
}
