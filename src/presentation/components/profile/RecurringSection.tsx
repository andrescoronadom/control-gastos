import { useMemo, useState } from 'react';
import { Repeat } from 'lucide-react';
import type { Category } from '../../../domain/models/category';
import type { ExpenseGroup } from '../../../domain/models/group';
import type { RecurringTemplate } from '../../../domain/models/settings';
import { formatMoney } from '../../../domain/services/money';
import {
  isRecurringDue,
  RECURRING_FREQUENCY_LABELS,
} from '../../../domain/services/recurring-schedule';
import { AdminSectionLayout } from '../management/AdminSectionLayout';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { FilterChip } from '../ui/FilterChip';
import {
  PastelAddTile,
  PastelTile,
  pickPastelTone,
} from '../ui/PastelTile';

type RecurringFilter = 'all' | 'active' | 'paused';

const RECURRING_FILTERS: Array<{ id: RecurringFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'active', label: 'Activos' },
  { id: 'paused', label: 'Pausados' },
];

export interface RecurringSectionProps {
  templates: ReadonlyArray<RecurringTemplate>;
  groups: ReadonlyArray<ExpenseGroup>;
  categories: ReadonlyArray<Category>;
  isLoading: boolean;
  confirmingId: string | null;
  onCreate: () => void;
  onEdit: (template: RecurringTemplate) => void;
  onConfirmNow: (template: RecurringTemplate) => void;
}

export function RecurringSection({
  templates,
  groups,
  categories,
  isLoading,
  confirmingId,
  onCreate,
  onEdit,
  onConfirmNow,
}: RecurringSectionProps) {
  const [filter, setFilter] = useState<RecurringFilter>('all');

  const activeCount = useMemo(
    () => templates.filter((t) => t.isActive).length,
    [templates],
  );

  const filteredTemplates = useMemo(() => {
    if (filter === 'active') return templates.filter((t) => t.isActive);
    if (filter === 'paused') return templates.filter((t) => !t.isActive);
    return templates;
  }, [templates, filter]);

  const groupsById = useMemo(
    () => new Map(groups.map((g) => [g.id, g.name])),
    [groups],
  );
  const categoriesById = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories],
  );

  const filterBar = (
    <div
      role="group"
      aria-label="Filtrar movimientos fijos"
      className="flex gap-2 overflow-x-auto pb-1"
    >
      {RECURRING_FILTERS.map((item) => (
        <FilterChip
          key={item.id}
          tone="obsidian"
          active={filter === item.id}
          onClick={() => setFilter(item.id)}
        >
          {item.label}
        </FilterChip>
      ))}
    </div>
  );

  return (
    <AdminSectionLayout
      countLabel={`${activeCount} ${activeCount === 1 ? 'fijo activo' : 'fijos activos'}`}
      description="Programa tus gastos o pagos fijos y regístralos en un toque al acercarse la fecha."
      createLabel="Nuevo gasto recurrente"
      onCreate={onCreate}
      filterBar={filterBar}
      isLoading={isLoading}
      loadingLabel="Cargando plantillas…"
    >
      {templates.length === 0 ? (
        <div className="space-y-3">
          <Card className="py-8 text-center space-y-2">
            <Repeat
              className="h-7 w-7 mx-auto text-[#868C98]"
              aria-hidden="true"
            />
            <p className="text-sm font-display font-semibold text-[#111315]">
              Sin movimientos fijos programados
            </p>
            <p className="text-xs text-[#525866]">
              Crea plantillas para arriendo, internet, suscripciones o nómina.
            </p>
          </Card>

          <div
            role="list"
            aria-label="Grilla de recurrentes"
            className="grid grid-cols-2 sm:grid-cols-3 gap-3"
          >
            <div role="listitem" className="h-full">
              <PastelAddTile
                label="Agregar fijo"
                onClick={onCreate}
                className="min-h-[118px]"
              />
            </div>
          </div>
        </div>
      ) : (
        <div
          role="list"
          aria-label="Grilla de recurrentes"
          className="grid grid-cols-2 sm:grid-cols-3 gap-3"
        >
          {filteredTemplates.map((tpl, idx) => {
            const due = isRecurringDue(tpl);
            const groupName = groupsById.get(tpl.groupId) ?? 'Grupo';
            const catName = categoriesById.get(tpl.categoryId) ?? 'Categoría';
            const badgeText = !tpl.isActive
              ? 'Pausado'
              : due
                ? 'Por confirmar'
                : 'Programado';

            return (
              <div key={tpl.id} role="listitem" className="h-full">
                <PastelTile
                  tone={pickPastelTone(idx)}
                  icon={Repeat}
                  title={tpl.title}
                  amountText={formatMoney(tpl.amountMinor, tpl.currency)}
                  subtitle={`${RECURRING_FREQUENCY_LABELS[tpl.frequency]} · ${tpl.nextDueOn} · ${groupName} / ${catName}`}
                  badge={
                    <span
                      className={[
                        'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold pastel-tile-badge',
                        due && tpl.isActive
                          ? 'bg-[#C4F82A] text-[#111315] text-on-lime'
                          : 'bg-white/85 text-[#111315]',
                      ].join(' ')}
                    >
                      {badgeText}
                    </span>
                  }
                  onClick={() => onEdit(tpl)}
                  footer={
                    tpl.isActive ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth
                        disabled={confirmingId === tpl.id}
                        onClick={() => onConfirmNow(tpl)}
                      >
                        {confirmingId === tpl.id
                          ? 'Registrando…'
                          : 'Registrar ahora'}
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            );
          })}

          <div role="listitem" className="h-full">
            <PastelAddTile
              label="Agregar fijo"
              onClick={onCreate}
              className="min-h-[118px]"
            />
          </div>
        </div>
      )}
    </AdminSectionLayout>
  );
}
