import type { Category } from '../../domain/models/category';
import type { ICategoryRepository } from '../../domain/ports/repositories';
import { createId } from '../../domain/services/id';
import { normalizeText, uniqueSlug } from '../../domain/services/text';
import { DomainValidationError } from '../errors';
import {
  categoryInputSchema,
  type CategoryInput,
  zodErrorsToFieldMap,
} from './schemas';

export interface CategoryServiceRepos {
  categories: ICategoryRepository;
}

function parseCategoryInput(input: CategoryInput) {
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = zodErrorsToFieldMap(parsed.error);
    const firstMsg =
      Object.values(fieldErrors)[0] ?? 'Revisa los datos de la categoría.';
    throw new DomainValidationError(firstMsg, fieldErrors);
  }
  return parsed.data;
}

export async function createCategory(
  repos: CategoryServiceRepos,
  input: CategoryInput,
): Promise<Category> {
  const data = parseCategoryInput(input);
  const existing = await repos.categories.listAll();
  const normalizedName = normalizeText(data.name);

  const duplicate = existing.find(
    (c) => !c.isArchived && normalizeText(c.name) === normalizedName,
  );
  if (duplicate) {
    throw new DomainValidationError(
      'Ya existe una categoría activa con ese nombre.',
      { name: 'Ya existe una categoría activa con ese nombre.' },
    );
  }

  const maxSortOrder = existing.reduce(
    (max, c) => (c.sortOrder > max ? c.sortOrder : max),
    0,
  );

  const category: Category = {
    id: createId(),
    name: data.name,
    slug: uniqueSlug(
      data.name,
      existing.map((c) => c.slug),
    ),
    scope: data.scope,
    color: data.color,
    icon: data.icon,
    sortOrder: maxSortOrder + 1,
    isSystem: false,
    isArchived: false,
    createdAt: new Date().toISOString(),
  };

  await repos.categories.add(category);
  return category;
}

export async function updateCategory(
  repos: CategoryServiceRepos,
  id: string,
  input: CategoryInput,
): Promise<Category> {
  const current = await repos.categories.getById(id);
  if (!current) {
    throw new DomainValidationError(
      'No se encontró la categoría seleccionada.',
    );
  }

  const data = parseCategoryInput(input);
  const existing = await repos.categories.listAll();
  const normalizedName = normalizeText(data.name);

  const duplicate = existing.find(
    (c) =>
      c.id !== id && !c.isArchived && normalizeText(c.name) === normalizedName,
  );
  if (duplicate) {
    throw new DomainValidationError(
      'Ya existe otra categoría activa con ese nombre.',
      { name: 'Ya existe otra categoría activa con ese nombre.' },
    );
  }

  const updatedSlug = current.isSystem
    ? current.slug
    : uniqueSlug(
        data.name,
        existing.filter((c) => c.id !== id).map((c) => c.slug),
      );

  const updated: Category = {
    ...current,
    name: data.name,
    slug: updatedSlug,
    scope: data.scope,
    color: data.color,
    icon: data.icon,
  };

  await repos.categories.put(updated);
  return updated;
}

export async function archiveCategory(
  repos: CategoryServiceRepos,
  id: string,
): Promise<Category> {
  const current = await repos.categories.getById(id);
  if (!current) {
    throw new DomainValidationError(
      'No se encontró la categoría seleccionada.',
    );
  }

  const updated: Category = {
    ...current,
    isArchived: true,
  };
  await repos.categories.put(updated);
  return updated;
}

export async function restoreCategory(
  repos: CategoryServiceRepos,
  id: string,
): Promise<Category> {
  const current = await repos.categories.getById(id);
  if (!current) {
    throw new DomainValidationError(
      'No se encontró la categoría seleccionada.',
    );
  }

  const existing = await repos.categories.listAll();
  const normalizedName = normalizeText(current.name);
  const duplicate = existing.find(
    (c) =>
      c.id !== id && !c.isArchived && normalizeText(c.name) === normalizedName,
  );
  if (duplicate) {
    throw new DomainValidationError(
      'Ya existe una categoría activa con ese nombre; renómbrala antes de restaurar.',
    );
  }

  const updated: Category = {
    ...current,
    isArchived: false,
  };
  await repos.categories.put(updated);
  return updated;
}

export async function deleteCategory(
  repos: CategoryServiceRepos,
  id: string,
): Promise<void> {
  const current = await repos.categories.getById(id);
  if (!current) {
    throw new DomainValidationError(
      'No se encontró la categoría seleccionada.',
    );
  }

  if (current.isSystem) {
    throw new DomainValidationError(
      'Las categorías base del sistema no se eliminan; puedes archivarla si no la necesitas.',
    );
  }

  const usage = await repos.categories.countUsage(id);
  if (usage > 0) {
    throw new DomainValidationError(
      'Esta categoría tiene movimientos o presupuestos asociados. Archívala para conservar el historial.',
    );
  }

  await repos.categories.delete(id);
}
