import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import type { GroupKind } from '../../../domain/models/common';
import type { ExpenseGroup } from '../../../domain/models/group';
import { AdminSectionLayout } from '../management/AdminSectionLayout';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { FilterChip } from '../ui/FilterChip';
import {
  PastelAddTile,
  PastelTile,
  pickPastelTone,
  type PastelTone,
} from '../ui/PastelTile';
import { getIcon } from '../ui/icon-registry';

type GroupKindFilter = 'all' | GroupKind;

const KIND_FILTERS: Array<{ id: GroupKindFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'personal', label: 'Personal' },
  { id: 'business', label: 'Emprendimiento' },
  { id: 'event', label: 'Evento' },
];

const KIND_LABELS: Record<GroupKind, string> = {
  personal: 'Personal',
  business: 'Emprendimiento',
  event: 'Evento',
};

function groupKindToPastelTone(kind: GroupKind, index: number): PastelTone {
  switch (kind) {
    case 'personal':
      return 'mint';
    case 'business':
      return 'lavender';
    case 'event':
      return 'peach';
    default:
      return pickPastelTone(index);
  }
}

export interface GroupsSectionProps {
  activeGroups: ReadonlyArray<ExpenseGroup>;
  archivedGroups: ReadonlyArray<ExpenseGroup>;
  defaultGroupId?: string;
  isLoading: boolean;
  onCreateGroup: () => void;
  onEditGroup: (group: ExpenseGroup) => void;
  onRestoreGroup: (id: string) => void;
}

export function GroupsSection({
  activeGroups,
  archivedGroups,
  defaultGroupId,
  isLoading,
  onCreateGroup,
  onEditGroup,
  onRestoreGroup,
}: GroupsSectionProps) {
  const [kindFilter, setKindFilter] = useState<GroupKindFilter>('all');
  const [showArchived, setShowArchived] = useState(false);

  const filteredGroups = useMemo(
    () =>
      kindFilter === 'all'
        ? activeGroups
        : activeGroups.filter((g) => g.groupKind === kindFilter),
    [activeGroups, kindFilter],
  );

  const filterBar = (
    <div
      role="group"
      aria-label="Filtrar grupos por tipo"
      className="flex gap-2 overflow-x-auto pb-1"
    >
      {KIND_FILTERS.map((filter) => (
        <FilterChip
          key={filter.id}
          tone="obsidian"
          active={kindFilter === filter.id}
          onClick={() => setKindFilter(filter.id)}
        >
          {filter.label}
        </FilterChip>
      ))}
    </div>
  );

  const archivedSection =
    archivedGroups.length > 0 ? (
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
          <span>Archivados ({archivedGroups.length})</span>
        </button>

        {showArchived ? (
          <div className="space-y-2">
            {archivedGroups.map((group) => (
              <Card
                key={group.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <span className="text-sm text-[#525866] truncate">
                  {group.name}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onRestoreGroup(group.id)}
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
      countLabel={`${activeGroups.length} ${
        activeGroups.length === 1 ? 'grupo activo' : 'grupos activos'
      }`}
      description="Separa gastos personales, del emprendimiento o de eventos especiales."
      createLabel="Nuevo grupo"
      onCreate={onCreateGroup}
      filterBar={filterBar}
      isLoading={isLoading}
      loadingLabel="Cargando grupos…"
      archivedSection={archivedSection}
    >
      <div
        className="grid grid-cols-2 sm:grid-cols-3 gap-3"
        role="list"
        aria-label="Grilla de grupos"
      >
        {filteredGroups.map((group, idx) => {
          const Icon = getIcon(group.icon);
          const isDefault = defaultGroupId === group.id || group.isDefault;
          return (
            <div key={group.id} role="listitem" className="h-full">
              <PastelTile
                tone={groupKindToPastelTone(group.groupKind, idx)}
                icon={Icon}
                title={group.name}
                subtitle={
                  group.description?.trim()
                    ? `${KIND_LABELS[group.groupKind]} · ${group.description}`
                    : KIND_LABELS[group.groupKind]
                }
                badge={
                  isDefault ? (
                    <span className="inline-flex items-center rounded-full bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-[#111315] pastel-tile-badge">
                      Default
                    </span>
                  ) : undefined
                }
                onClick={() => onEditGroup(group)}
                className="min-h-[112px]"
              />
            </div>
          );
        })}

        <div role="listitem" className="h-full">
          <PastelAddTile
            label="Agregar grupo"
            onClick={onCreateGroup}
            className="min-h-[112px]"
          />
        </div>
      </div>
    </AdminSectionLayout>
  );
}
