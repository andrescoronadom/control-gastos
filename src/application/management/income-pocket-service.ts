import { z } from 'zod';
import type { IncomePocket, IncomePocketKind } from '../../domain/models/income-pocket';
import type { IIncomePocketRepository } from '../../domain/ports/repositories';
import { createId } from '../../domain/services/id';
import { DomainValidationError } from '../errors';
import { zodErrorsToFieldMap } from './schemas';

export const incomePocketInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'El nombre de la bolsa debe tener al menos 2 caracteres.')
    .max(60, 'El nombre no puede superar 60 caracteres.'),
  description: z
    .string()
    .trim()
    .max(200, 'La descripción no puede superar 200 caracteres.')
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  kind: z.enum(['personal', 'business', 'savings', 'other'], {
    message: 'Elige un tipo de bolsa válido.',
  }),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Elige un color hexadecimal válido.'),
  icon: z.string().trim().min(1, 'Elige un ícono para la bolsa.'),
  isDefault: z.boolean().optional(),
});

export type IncomePocketInput = {
  name: string;
  description?: string;
  kind: IncomePocketKind;
  color: string;
  icon: string;
  isDefault?: boolean;
};

function parsePocketInput(input: IncomePocketInput) {
  const parsed = incomePocketInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorsToFieldMap(parsed.error);
    const firstMsg =
      Object.values(fieldErrors)[0] ?? 'Revisa los datos de la bolsa.';
    throw new DomainValidationError(firstMsg, fieldErrors);
  }
  return parsed.data;
}

async function clearOtherDefaults(
  repo: IIncomePocketRepository,
  keepId: string,
  nowIso: string,
): Promise<void> {
  const all = await repo.listAll();
  for (const p of all) {
    if (p.id !== keepId && p.isDefault) {
      await repo.save({ ...p, isDefault: false, updatedAt: nowIso });
    }
  }
}

export async function createIncomePocket(
  repo: IIncomePocketRepository,
  input: IncomePocketInput,
): Promise<IncomePocket> {
  const data = parsePocketInput(input);
  const all = await repo.listAll();
  const duplicate = all.find(
    (p) =>
      !p.isArchived && p.name.toLowerCase() === data.name.toLowerCase(),
  );
  if (duplicate) {
    throw new DomainValidationError('Ya existe una bolsa con ese nombre.', {
      name: 'Ya existe una bolsa con ese nombre.',
    });
  }

  const maxSortOrder = all.reduce(
    (max, p) => (p.sortOrder > max ? p.sortOrder : max),
    0,
  );
  const nowIso = new Date().toISOString();
  const isDefault = Boolean(data.isDefault);

  const pocket: IncomePocket = {
    id: createId(),
    name: data.name,
    description: data.description,
    kind: data.kind,
    color: data.color,
    icon: data.icon,
    isDefault,
    isArchived: false,
    sortOrder: maxSortOrder + 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isDefault) {
    await clearOtherDefaults(repo, pocket.id, nowIso);
  }

  await repo.save(pocket);
  return pocket;
}

export async function updateIncomePocket(
  repo: IIncomePocketRepository,
  id: string,
  input: IncomePocketInput,
): Promise<IncomePocket> {
  const existing = await repo.getById(id);
  if (!existing) {
    throw new DomainValidationError('No se encontró la bolsa seleccionada.');
  }

  const data = parsePocketInput(input);
  const all = await repo.listAll();
  const duplicate = all.find(
    (p) =>
      p.id !== id &&
      !p.isArchived &&
      p.name.toLowerCase() === data.name.toLowerCase(),
  );
  if (duplicate) {
    throw new DomainValidationError('Ya existe otra bolsa con ese nombre.', {
      name: 'Ya existe otra bolsa con ese nombre.',
    });
  }

  const nowIso = new Date().toISOString();
  const nextDefault =
    data.isDefault !== undefined ? data.isDefault : existing.isDefault;

  if (nextDefault && !existing.isDefault) {
    await clearOtherDefaults(repo, id, nowIso);
  }

  const updated: IncomePocket = {
    ...existing,
    name: data.name,
    description: data.description,
    kind: data.kind,
    color: data.color,
    icon: data.icon,
    isDefault: nextDefault,
    updatedAt: nowIso,
  };

  await repo.save(updated);
  return updated;
}

export async function archiveIncomePocket(
  repo: IIncomePocketRepository,
  id: string,
): Promise<void> {
  const existing = await repo.getById(id);
  if (!existing) {
    throw new DomainValidationError('No se encontró la bolsa.');
  }
  const all = await repo.listAll();
  const active = all.filter((p) => !p.isArchived);
  if (active.length <= 1 && !existing.isArchived) {
    throw new DomainValidationError(
      'Debes mantener al menos una bolsa de ingreso activa.',
    );
  }

  const nowIso = new Date().toISOString();
  await repo.save({
    ...existing,
    isArchived: true,
    isDefault: false,
    updatedAt: nowIso,
  });

  if (existing.isDefault) {
    const replacement = active.find((p) => p.id !== id);
    if (replacement) {
      await repo.save({
        ...replacement,
        isDefault: true,
        updatedAt: nowIso,
      });
    }
  }
}

export async function restoreIncomePocket(
  repo: IIncomePocketRepository,
  id: string,
): Promise<void> {
  const existing = await repo.getById(id);
  if (!existing) {
    throw new DomainValidationError('No se encontró la bolsa.');
  }
  await repo.save({
    ...existing,
    isArchived: false,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteIncomePocket(
  repo: IIncomePocketRepository,
  id: string,
): Promise<void> {
  const usage = await repo.countUsage(id);
  if (usage > 0) {
    throw new DomainValidationError(
      `No puedes eliminar esta bolsa porque tiene ${usage} movimientos asociados. Archívala en su lugar para conservar el historial.`,
    );
  }
  await repo.delete(id);
}
