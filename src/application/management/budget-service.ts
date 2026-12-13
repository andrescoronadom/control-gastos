import type { Budget } from '../../domain/models/budget';
import type {
  IBudgetRepository,
  ICategoryRepository,
  IGroupRepository,
} from '../../domain/ports/repositories';
import { createId } from '../../domain/services/id';
import { DomainValidationError } from '../errors';
import {
  budgetInputSchema,
  type BudgetInput,
  zodErrorsToFieldMap,
} from './schemas';

export interface BudgetServiceRepos {
  budgets: IBudgetRepository;
  groups: IGroupRepository;
  categories: ICategoryRepository;
}

function parseBudgetInput(input: BudgetInput) {
  const parsed = budgetInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorsToFieldMap(parsed.error);
    const firstMsg =
      Object.values(fieldErrors)[0] ?? 'Revisa los datos del presupuesto.';
    throw new DomainValidationError(firstMsg, fieldErrors);
  }
  return parsed.data;
}

async function assertTargetExists(
  repos: Pick<BudgetServiceRepos, 'groups' | 'categories'>,
  targetType: 'group' | 'category',
  targetId: string,
): Promise<void> {
  if (targetType === 'group') {
    const group = await repos.groups.getById(targetId);
    if (!group) {
      throw new DomainValidationError('El grupo seleccionado no existe.', {
        targetId: 'Selecciona un grupo válido.',
      });
    }
    return;
  }

  const category = await repos.categories.getById(targetId);
  if (!category) {
    throw new DomainValidationError('La categoría seleccionada no existe.', {
      targetId: 'Selecciona una categoría válida.',
    });
  }
}

export async function createBudget(
  repos: BudgetServiceRepos,
  input: BudgetInput,
): Promise<Budget> {
  const data = parseBudgetInput(input);
  await assertTargetExists(repos, data.targetType, data.targetId);

  const nowIso = new Date().toISOString();
  const budget: Budget = {
    id: createId(),
    name: data.name,
    targetType: data.targetType,
    targetId: data.targetId,
    periodType: data.periodType,
    startsOn: data.periodType === 'custom_range' ? data.startsOn : undefined,
    endsOn: data.periodType === 'custom_range' ? data.endsOn : undefined,
    limitAmountMinor: data.limitAmountMinor,
    warnThresholdPct: data.warnThresholdPct,
    isActive: data.isActive,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await repos.budgets.save(budget);
  return budget;
}

export async function updateBudget(
  repos: BudgetServiceRepos,
  id: string,
  input: BudgetInput,
): Promise<Budget> {
  const current = await repos.budgets.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el presupuesto seleccionado.');
  }

  const data = parseBudgetInput(input);
  await assertTargetExists(repos, data.targetType, data.targetId);

  const updated: Budget = {
    ...current,
    name: data.name,
    targetType: data.targetType,
    targetId: data.targetId,
    periodType: data.periodType,
    startsOn: data.periodType === 'custom_range' ? data.startsOn : undefined,
    endsOn: data.periodType === 'custom_range' ? data.endsOn : undefined,
    limitAmountMinor: data.limitAmountMinor,
    warnThresholdPct: data.warnThresholdPct,
    isActive: data.isActive,
    updatedAt: new Date().toISOString(),
  };

  await repos.budgets.save(updated);
  return updated;
}

export async function toggleBudgetActive(
  repos: Pick<BudgetServiceRepos, 'budgets'>,
  id: string,
  isActive: boolean,
): Promise<Budget> {
  const current = await repos.budgets.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el presupuesto seleccionado.');
  }

  const updated: Budget = {
    ...current,
    isActive,
    updatedAt: new Date().toISOString(),
  };
  await repos.budgets.save(updated);
  return updated;
}

export async function deleteBudget(
  repos: Pick<BudgetServiceRepos, 'budgets'>,
  id: string,
): Promise<void> {
  const current = await repos.budgets.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el presupuesto seleccionado.');
  }
  await repos.budgets.delete(id);
}
