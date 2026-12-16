import type { AppDatabase } from '../../infrastructure/persistence/dexie-db';
import { DEFAULT_SETTINGS } from '../../infrastructure/persistence/seeds';
import { DomainValidationError } from '../errors';

export interface TagSummaryItem {
  tag: string;
  usageCount: number;
}

export function normalizeTagName(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '-')
    .toLowerCase();
}

export async function listTagsWithCounts(
  db: AppDatabase,
): Promise<TagSummaryItem[]> {
  const [settingsRow, expenses] = await Promise.all([
    db.settings.get('singleton'),
    db.expenses.toArray(),
  ]);

  const counts = new Map<string, number>();
  for (const rawSaved of settingsRow?.savedTags ?? []) {
    const normalized = normalizeTagName(rawSaved);
    if (normalized && !counts.has(normalized)) {
      counts.set(normalized, 0);
    }
  }

  for (const exp of expenses) {
    for (const rawTag of exp.tags) {
      const normalized = normalizeTagName(rawTag);
      if (!normalized) continue;
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, usageCount]) => ({ tag, usageCount }))
    .sort((a, b) => a.tag.localeCompare(b.tag, 'es'));
}

export async function createTag(
  db: AppDatabase,
  rawTag: string,
): Promise<string> {
  const normalized = normalizeTagName(rawTag);
  if (normalized.length < 2 || normalized.length > 30) {
    throw new DomainValidationError(
      'La etiqueta debe tener entre 2 y 30 caracteres.',
    );
  }

  const existing = await listTagsWithCounts(db);
  if (existing.some((item) => item.tag === normalized)) {
    throw new DomainValidationError(`La etiqueta #${normalized} ya existe.`);
  }

  const settings = (await db.settings.get('singleton')) ?? { ...DEFAULT_SETTINGS };
  const nextSaved = Array.from(
    new Set([...(settings.savedTags ?? []).map(normalizeTagName), normalized]),
  ).filter(Boolean);

  await db.settings.put({
    ...settings,
    savedTags: nextSaved,
  });

  return normalized;
}

export async function renameTag(
  db: AppDatabase,
  oldTag: string,
  newRawTag: string,
): Promise<string> {
  const oldNorm = normalizeTagName(oldTag);
  const newNorm = normalizeTagName(newRawTag);

  if (newNorm.length < 2 || newNorm.length > 30) {
    throw new DomainValidationError(
      'La nueva etiqueta debe tener entre 2 y 30 caracteres.',
    );
  }
  if (oldNorm === newNorm) {
    return newNorm;
  }

  await db.transaction('rw', [db.expenses, db.settings], async () => {
    const [settingsRow, expenses] = await Promise.all([
      db.settings.get('singleton'),
      db.expenses.toArray(),
    ]);
    const now = new Date().toISOString();

    for (const exp of expenses) {
      if (exp.tags.some((t) => normalizeTagName(t) === oldNorm)) {
        const nextTags = Array.from(
          new Set(
            exp.tags.map((t) =>
              normalizeTagName(t) === oldNorm ? newNorm : normalizeTagName(t),
            ),
          ),
        ).filter(Boolean);
        await db.expenses.put({
          ...exp,
          tags: nextTags,
          updatedAt: now,
        });
      }
    }

    const settings = settingsRow ?? { ...DEFAULT_SETTINGS };
    const nextSaved = Array.from(
      new Set(
        (settings.savedTags ?? [])
          .map(normalizeTagName)
          .filter((t) => t && t !== oldNorm)
          .concat(newNorm),
      ),
    );
    await db.settings.put({
      ...settings,
      savedTags: nextSaved,
    });
  });

  return newNorm;
}

export async function deleteTag(db: AppDatabase, rawTag: string): Promise<void> {
  const target = normalizeTagName(rawTag);

  await db.transaction('rw', [db.expenses, db.settings], async () => {
    const [settingsRow, expenses] = await Promise.all([
      db.settings.get('singleton'),
      db.expenses.toArray(),
    ]);
    const now = new Date().toISOString();

    for (const exp of expenses) {
      if (exp.tags.some((t) => normalizeTagName(t) === target)) {
        const nextTags = exp.tags
          .map(normalizeTagName)
          .filter((t) => t && t !== target);
        await db.expenses.put({
          ...exp,
          tags: nextTags,
          updatedAt: now,
        });
      }
    }

    const settings = settingsRow ?? { ...DEFAULT_SETTINGS };
    const nextSaved = (settings.savedTags ?? [])
      .map(normalizeTagName)
      .filter((t) => t && t !== target);
    await db.settings.put({
      ...settings,
      savedTags: nextSaved,
    });
  });
}
