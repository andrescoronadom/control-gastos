import { z } from 'zod';
import type { PaymentMethod } from '../../domain/models/common';
import type { PaymentAccount } from '../../domain/models/payment-account';
import type { IPaymentAccountRepository } from '../../domain/ports/repositories';
import { createId } from '../../domain/services/id';
import { normalizeText } from '../../domain/services/text';
import { DomainValidationError } from '../errors';
import { zodErrorsToFieldMap } from './schemas';

export const paymentAccountInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Escribe un nombre válido (mínimo 2 caracteres).')
    .max(40, 'El nombre no puede superar 40 caracteres.'),
  baseMethod: z.enum(
    ['cash', 'debit_card', 'credit_card', 'transfer', 'other'],
    { message: 'Elige un tipo de medio válido.' },
  ),
  supportsInstallments: z.boolean().optional(),
  closingDay: z.number().int().min(1).max(28).optional(),
  dueDay: z.number().int().min(1).max(28).optional(),
  icon: z.string().trim().min(1).default('credit-card'),
  color: z.string().trim().min(1).default('#0E6F55'),
});

export type PaymentAccountInput = z.input<typeof paymentAccountInputSchema>;

export interface PaymentAccountServiceRepos {
  paymentAccounts: IPaymentAccountRepository;
}

const DEFAULT_ICON_BY_METHOD: Record<PaymentMethod, string> = {
  cash: 'banknote',
  debit_card: 'credit-card',
  credit_card: 'credit-card',
  transfer: 'landmark',
  other: 'wallet',
};

function parseInput(input: PaymentAccountInput) {
  const parsed = paymentAccountInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorsToFieldMap(parsed.error);
    const firstMsg =
      Object.values(fieldErrors)[0] ?? 'Revisa los datos del medio de pago.';
    throw new DomainValidationError(firstMsg, fieldErrors);
  }
  return parsed.data;
}

export async function createPaymentAccount(
  repos: PaymentAccountServiceRepos,
  input: PaymentAccountInput,
): Promise<PaymentAccount> {
  const data = parseInput(input);
  const existing = await repos.paymentAccounts.listAll();
  const normalizedName = normalizeText(data.name);

  if (
    existing.some(
      (a) => !a.isArchived && normalizeText(a.name) === normalizedName,
    )
  ) {
    throw new DomainValidationError(
      'Ya existe un medio de pago activo con ese nombre.',
      { name: 'Ya existe un medio de pago activo con ese nombre.' },
    );
  }

  const maxSortOrder = existing.reduce(
    (max, a) => (a.sortOrder > max ? a.sortOrder : max),
    0,
  );
  const now = new Date().toISOString();
  const supportsInstallments =
    data.baseMethod === 'credit_card'
      ? (data.supportsInstallments ?? true)
      : false;

  const account: PaymentAccount = {
    id: createId(),
    name: data.name,
    baseMethod: data.baseMethod,
    supportsInstallments,
    closingDay: supportsInstallments ? data.closingDay : undefined,
    dueDay: supportsInstallments ? data.dueDay : undefined,
    icon: data.icon || DEFAULT_ICON_BY_METHOD[data.baseMethod],
    color: data.color,
    sortOrder: maxSortOrder + 1,
    isSystem: false,
    isArchived: false,
    createdAt: now,
    updatedAt: now,
  };

  await repos.paymentAccounts.save(account);
  return account;
}

export async function updatePaymentAccount(
  repos: PaymentAccountServiceRepos,
  id: string,
  input: PaymentAccountInput,
): Promise<PaymentAccount> {
  const current = await repos.paymentAccounts.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el medio de pago.');
  }

  const data = parseInput(input);
  const existing = await repos.paymentAccounts.listAll();
  const normalizedName = normalizeText(data.name);

  if (
    existing.some(
      (a) =>
        a.id !== id && !a.isArchived && normalizeText(a.name) === normalizedName,
    )
  ) {
    throw new DomainValidationError(
      'Ya existe otro medio de pago activo con ese nombre.',
      { name: 'Ya existe otro medio de pago activo con ese nombre.' },
    );
  }

  const supportsInstallments =
    data.baseMethod === 'credit_card'
      ? (data.supportsInstallments ?? current.supportsInstallments)
      : false;

  const updated: PaymentAccount = {
    ...current,
    name: data.name,
    baseMethod: data.baseMethod,
    supportsInstallments,
    closingDay: supportsInstallments ? data.closingDay : undefined,
    dueDay: supportsInstallments ? data.dueDay : undefined,
    icon: data.icon || current.icon,
    color: data.color,
    updatedAt: new Date().toISOString(),
  };

  await repos.paymentAccounts.save(updated);
  return updated;
}

export async function archivePaymentAccount(
  repos: PaymentAccountServiceRepos,
  id: string,
): Promise<void> {
  const current = await repos.paymentAccounts.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el medio de pago.');
  }
  await repos.paymentAccounts.save({
    ...current,
    isArchived: true,
    updatedAt: new Date().toISOString(),
  });
}

export async function restorePaymentAccount(
  repos: PaymentAccountServiceRepos,
  id: string,
): Promise<void> {
  const current = await repos.paymentAccounts.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el medio de pago.');
  }
  await repos.paymentAccounts.save({
    ...current,
    isArchived: false,
    updatedAt: new Date().toISOString(),
  });
}

export async function deletePaymentAccount(
  repos: PaymentAccountServiceRepos,
  id: string,
): Promise<void> {
  const current = await repos.paymentAccounts.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el medio de pago.');
  }
  if (current.isSystem) {
    throw new DomainValidationError(
      'Los medios base del sistema no se pueden eliminar (puedes archivarlos si no los usas).',
    );
  }
  await repos.paymentAccounts.delete(id);
}
