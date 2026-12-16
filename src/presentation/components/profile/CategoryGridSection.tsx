import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Plus, RotateCcw } from 'lucide-react';
import { useDatabase } from '../../../app/database-context';
import type { Category } from '../../../domain/models/category';
import type { CategoryScope } from '../../../domain/models/common';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { getIcon } from '../ui/icon-registry';

type ScopeFilter = 'all' | CategoryScope;

const SCOPE_FILTERS: Array<{ id: ScopeFilter; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'personal', label: 'Personal' },
  { id: 'business', label: 'Emprendimiento' },
  { id: 'both', label: 'Ambos' },
];

export interface CategoryGridSectionProps {
  activeCategories: ReadonlyArray<Category>;
  archivedCategories: ReadonlyArray<Category>;
  isLoading: boolean;
  onCreateCategory: () => void;
  onEditCategory: (category: Category) => void;
  onRestoreCategory: (id: string) => void;
}

export function CategoryGridSection({
  activeCategories,
  archivedCategories,
  isLoading,
  onCreateCategory,
  onEditCategory,
  onRestoreCategory,
}: CategoryGridSectionProps) {
  const { db } = useDatabase();
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [showArchived, setShowArchived] = useState(false);

  const countByCategoryId = useLiveQuery(async () => {
    const allocations = await db.allocations.toArray();
    const counts = new Map<string, Set<string>>();
    for (const alloc of allocations) {
      let set = counts.get(alloc.categoryId);
      if (!set) {
        set = new Set<string>();
        counts.set(alloc.categoryId, set);
      }
      set.add(alloc.expenseId);
    }
    const result = new Map<string, number>();
    for (const [catId, expSet] of counts.entries()) {
      result.set(catId, expSet.size);
    }
    return result;
  }, [db]);

  const filteredCategories = useMemo(
    () =>
      scopeFilter === 'all'
        ? activeCategories
        : activeCategories.filter((c) => c.scope === scopeFilter),
    [activeCategories, scopeFilter],
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-[#64748B]">
          Toca cualquier categoría para editarla, ocultarla o eliminarla.
        </p>
        <Button variant="primary" size="md" onClick={onCreateCategory}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>+ Nueva</span>
        </Button>
      </div>

      <div
        role="group"
        aria-label="Filtrar categorías por ámbito"
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {SCOPE_FILTERS.map((filter) => {
          const selected = scopeFilter === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              onClick={() => setScopeFilter(filter.id)}
              className={[
                'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-executive cursor-pointer',
                selected
                  ? 'bg-emerald-50 text-[#0E6F55] border border-emerald-200 font-semibold'
                  : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
              ].join(' ')}
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <Card className="py-6 text-center text-sm text-[#64748B]">
          Cargando categorías…
        </Card>
      ) : (
        <div
          className="grid grid-cols-3 gap-2.5"
          role="list"
          aria-label="Grilla de categorías"
        >
          {filteredCategories.map((category) => {
            const Icon = getIcon(category.icon);
            const count = countByCategoryId?.get(category.id) ?? 0;
            return (
              <button
                key={category.id}
                type="button"
                role="listitem"
                onClick={() => onEditCategory(category)}
                className="flex flex-col items-center justify-center gap-1.5 min-h-24 rounded-2xl border border-slate-200/90 bg-white hover:bg-slate-50 p-2.5 text-center shadow-[0_1px_4px_rgba(15,23,42,0.03)] transition-executive cursor-pointer"
              >
                <span
                  className="h-10 w-10 rounded-2xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${category.color}20` }}
                >
                  <Icon
                    className="h-5 w-5"
                    style={{ color: category.color }}
                    aria-hidden="true"
                  />
                </span>
                <span className="text-xs font-semibold text-[#0F172A] line-clamp-2 leading-tight">
                  {category.name}
                </span>
                <span className="text-[11px] text-[#64748B] font-mono-tabular">
                  {count === 0
                    ? 'Sin gastos'
                    : count === 1
                      ? '1 gasto'
                      : `${count} gastos`}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={onCreateCategory}
            className="flex flex-col items-center justify-center gap-1.5 min-h-24 rounded-2xl border-2 border-dashed border-slate-300 bg-transparent hover:bg-slate-50/70 p-2.5 text-center text-[#0E6F55] transition-executive cursor-pointer"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span className="text-xs font-semibold">Nueva</span>
          </button>
        </div>
      )}

      {archivedCategories.length > 0 ? (
        <div className="pt-2 space-y-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="inline-flex items-center gap-2 min-h-11 text-xs font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
          >
            {showArchived ? (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Archivadas ({archivedCategories.length})</span>
          </button>

          {showArchived ? (
            <div className="space-y-2">
              {archivedCategories.map((category) => (
                <Card
                  key={category.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <span className="text-sm text-[#475569] truncate">
                    {category.name}
                  </span>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => onRestoreCategory(category.id)}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Restaurar</span>
                  </Button>
                </Card>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
