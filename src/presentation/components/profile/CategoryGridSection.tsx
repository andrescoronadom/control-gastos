import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { useDatabase } from '../../../app/database-context';
import type { Category } from '../../../domain/models/category';
import type { CategoryScope } from '../../../domain/models/common';
import { AdminSectionLayout } from '../management/AdminSectionLayout';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { FilterChip } from '../ui/FilterChip';
import {
  PastelAddTile,
  PastelTile,
  pickPastelTone,
} from '../ui/PastelTile';
import { getIcon } from '../ui/icon-registry';

type ScopeFilter = 'all' | CategoryScope;

const SCOPE_FILTERS: Array<{ id: ScopeFilter; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'personal', label: 'Personal' },
  { id: 'business', label: 'Emprendimiento' },
  { id: 'both', label: 'Ambos' },
];

const SCOPE_BADGES: Record<CategoryScope, string> = {
  personal: 'Personal',
  business: 'Negocio',
  both: 'Ambos',
};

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

  const filterBar = (
    <div
      role="group"
      aria-label="Filtrar categorías por ámbito"
      className="flex gap-2 overflow-x-auto pb-1"
    >
      {SCOPE_FILTERS.map((filter) => (
        <FilterChip
          key={filter.id}
          tone="obsidian"
          active={scopeFilter === filter.id}
          onClick={() => setScopeFilter(filter.id)}
        >
          {filter.label}
        </FilterChip>
      ))}
    </div>
  );

  const archivedSection =
    archivedCategories.length > 0 ? (
      <div className="pt-2 space-y-2">
        <button
          type="button"
          onClick={() => setShowArchived((v) => !v)}
          className="inline-flex items-center gap-2 min-h-11 text-xs font-medium text-[#525866] hover:text-[#111315] cursor-pointer"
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
                <span className="text-sm text-[#525866] truncate">
                  {category.name}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onRestoreCategory(category.id)}
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restaurar</span>
                </Button>
              </Card>
            ))}
          </div>
        ) : null}
      </div>
    ) : null;

  return (
    <AdminSectionLayout
      countLabel={`${activeCategories.length} ${
        activeCategories.length === 1 ? 'categoría activa' : 'categorías activas'
      }`}
      description="Toca cualquier categoría para editarla, ocultarla o eliminarla."
      createLabel="Nueva categoría"
      onCreate={onCreateCategory}
      filterBar={filterBar}
      isLoading={isLoading}
      loadingLabel="Cargando categorías…"
      archivedSection={archivedSection}
    >
      <div
        className="grid grid-cols-2 sm:grid-cols-3 gap-3"
        role="list"
        aria-label="Grilla de categorías"
      >
        {filteredCategories.map((category, idx) => {
          const Icon = getIcon(category.icon);
          const count = countByCategoryId?.get(category.id) ?? 0;
          const countText =
            count === 0
              ? 'Sin gastos'
              : count === 1
                ? '1 gasto'
                : `${count} gastos`;

          return (
            <div key={category.id} role="listitem" className="h-full">
              <PastelTile
                tone={pickPastelTone(idx)}
                icon={Icon}
                title={category.name}
                subtitle={countText}
                badge={
                  <span className="inline-flex items-center rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#111315] pastel-tile-badge">
                    {SCOPE_BADGES[category.scope]}
                  </span>
                }
                onClick={() => onEditCategory(category)}
                className="min-h-[112px]"
              />
            </div>
          );
        })}

        <div role="listitem" className="h-full">
          <PastelAddTile
            label="Nueva"
            onClick={onCreateCategory}
            className="min-h-[112px]"
          />
        </div>
      </div>
    </AdminSectionLayout>
  );
}
