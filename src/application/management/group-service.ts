import type { ExpenseGroup } from '../../domain/models/group';
import type {
  IGroupRepository,
  ISettingsRepository,
} from '../../domain/ports/repositories';
import { createId } from '../../domain/services/id';
import { normalizeText, uniqueSlug } from '../../domain/services/text';
import { DomainValidationError } from '../errors';
import {
  groupInputSchema,
  type GroupInput,
  zodErrorsToFieldMap,
} from './schemas';

export interface GroupServiceRepos {
  groups: IGroupRepository;
  settings: ISettingsRepository;
}

function parseGroupInput(input: GroupInput) {
  const parsed = groupInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorsToFieldMap(parsed.error);
    const firstMsg =
      Object.values(fieldErrors)[0] ?? 'Revisa los datos del grupo.';
    throw new DomainValidationError(firstMsg, fieldErrors);
  }
  return parsed.data;
}

export async function createGroup(
  repos: GroupServiceRepos,
  input: GroupInput,
): Promise<ExpenseGroup> {
  const data = parseGroupInput(input);
  const existing = await repos.groups.listAll();
  const normalizedName = normalizeText(data.name);

  const duplicate = existing.find(
    (g) => !g.isArchived && normalizeText(g.name) === normalizedName,
  );
  if (duplicate) {
    throw new DomainValidationError(
      'Ya existe un grupo activo con ese nombre.',
      { name: 'Ya existe un grupo activo con ese nombre.' },
    );
  }

  const nowIso = new Date().toISOString();
  const group: ExpenseGroup = {
    id: createId(),
    name: data.name,
    slug: uniqueSlug(
      data.name,
      existing.map((g) => g.slug),
    ),
    groupKind: data.groupKind,
    description: data.description,
    color: data.color,
    icon: data.icon,
    startsOn: data.startsOn,
    endsOn: data.endsOn,
    isDefault: false,
    isArchived: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await repos.groups.add(group);
  return group;
}

export async function updateGroup(
  repos: GroupServiceRepos,
  id: string,
  input: GroupInput,
): Promise<ExpenseGroup> {
  const current = await repos.groups.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el grupo seleccionado.');
  }

  const data = parseGroupInput(input);
  const existing = await repos.groups.listAll();
  const normalizedName = normalizeText(data.name);

  const duplicate = existing.find(
    (g) =>
      g.id !== id && !g.isArchived && normalizeText(g.name) === normalizedName,
  );
  if (duplicate) {
    throw new DomainValidationError(
      'Ya existe otro grupo activo con ese nombre.',
      { name: 'Ya existe otro grupo activo con ese nombre.' },
    );
  }

  const updated: ExpenseGroup = {
    ...current,
    name: data.name,
    slug: uniqueSlug(
      data.name,
      existing.filter((g) => g.id !== id).map((g) => g.slug),
    ),
    groupKind: data.groupKind,
    description: data.description,
    color: data.color,
    icon: data.icon,
    startsOn: data.startsOn,
    endsOn: data.endsOn,
    updatedAt: new Date().toISOString(),
  };

  await repos.groups.put(updated);
  return updated;
}

export async function archiveGroup(
  repos: GroupServiceRepos,
  id: string,
): Promise<ExpenseGroup> {
  const current = await repos.groups.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el grupo seleccionado.');
  }

  const settings = await repos.settings.get();
  if (settings.defaultGroupId === id || current.isDefault) {
    throw new DomainValidationError(
      'Elige otro grupo predeterminado antes de archivar este',
    );
  }

  const updated: ExpenseGroup = {
    ...current,
    isArchived: true,
    updatedAt: new Date().toISOString(),
  };
  await repos.groups.put(updated);
  return updated;
}

export async function restoreGroup(
  repos: GroupServiceRepos,
  id: string,
): Promise<ExpenseGroup> {
  const current = await repos.groups.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el grupo seleccionado.');
  }

  const existing = await repos.groups.listAll();
  const normalizedName = normalizeText(current.name);
  const duplicate = existing.find(
    (g) =>
      g.id !== id && !g.isArchived && normalizeText(g.name) === normalizedName,
  );
  if (duplicate) {
    throw new DomainValidationError(
      'Ya existe un grupo activo con ese nombre; renombra o archiva el duplicado antes de restaurar.',
    );
  }

  const updated: ExpenseGroup = {
    ...current,
    isArchived: false,
    updatedAt: new Date().toISOString(),
  };
  await repos.groups.put(updated);
  return updated;
}

export async function setDefaultGroup(
  repos: GroupServiceRepos,
  id: string,
): Promise<void> {
  const target = await repos.groups.getById(id);
  if (!target) {
    throw new DomainValidationError('No se encontró el grupo seleccionado.');
  }
  if (target.isArchived) {
    throw new DomainValidationError(
      'No puedes usar un grupo archivado como predeterminado.',
    );
  }

  const all = await repos.groups.listAll();
  const nowIso = new Date().toISOString();

  await Promise.all(
    all.map((group) => {
      const shouldBeDefault = group.id === id;
      if (Boolean(group.isDefault) === shouldBeDefault) {
        return Promise.resolve();
      }
      return repos.groups.put({
        ...group,
        isDefault: shouldBeDefault,
        updatedAt: nowIso,
      });
    }),
  );

  await repos.settings.update({ defaultGroupId: id });
}

export async function deleteGroup(
  repos: GroupServiceRepos,
  id: string,
): Promise<void> {
  const current = await repos.groups.getById(id);
  if (!current) {
    throw new DomainValidationError('No se encontró el grupo seleccionado.');
  }

  const settings = await repos.settings.get();
  if (settings.defaultGroupId === id || current.isDefault) {
    throw new DomainValidationError(
      'Elige otro grupo predeterminado antes de eliminar este.',
    );
  }

  const usage = await repos.groups.countUsage(id);
  if (usage > 0) {
    throw new DomainValidationError(
      'Este grupo tiene movimientos, pedidos o presupuestos asociados. Archívalo para conservar el historial.',
    );
  }

  await repos.groups.delete(id);
}
