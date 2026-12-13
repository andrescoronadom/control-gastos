/**
 * Normaliza un texto para comparaciones insensibles a mayúsculas, tildes y espacios extras.
 */
export function normalizeText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Convierte un texto en un slug limpio en minúsculas con guiones.
 */
export function slugify(input: string): string {
  return normalizeText(input)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

/**
 * Genera un slug único evitando colisiones con la lista de slugs existentes.
 */
export function uniqueSlug(baseInput: string, existingSlugs: string[]): string {
  const base = slugify(baseInput) || 'item';
  const taken = new Set(existingSlugs);
  if (!taken.has(base)) {
    return base;
  }

  let suffix = 2;
  while (taken.has(`${base}-${suffix}`)) {
    suffix += 1;
  }
  return `${base}-${suffix}`;
}
