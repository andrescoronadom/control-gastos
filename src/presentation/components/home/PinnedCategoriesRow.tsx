import { useEffect, useState } from 'react';
import { Check, Pin, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Category } from '../../../domain/models/category';
import type { CurrencyCode } from '../../../domain/models/common';
import {
  MASKED_MONEY,
  type PinnedCategorySummary,
} from '../../../domain/services/home-balance';
import { formatMoney } from '../../../domain/services/money';
import { Button } from '../ui/Button';
import { pickPastelTone } from '../ui/PastelTile';
import { Sheet } from '../ui/Sheet';
import { getIcon } from '../ui/icon-registry';

export interface PinnedCategoriesRowProps {
  summaries: ReadonlyArray<PinnedCategorySummary>;
  activeCategories: ReadonlyArray<Category>;
  pinnedIds: ReadonlyArray<string>;
  currency: CurrencyCode;
  privacyMode: boolean;
  queryString?: string;
  onSavePinned: (nextIds: string[]) => Promise<void> | void;
}

const MAX_PINNED = 3;

export function PinnedCategoriesRow({
  summaries,
  activeCategories,
  pinnedIds,
  currency,
  privacyMode,
  queryString = '',
  onSavePinned,
}: PinnedCategoriesRowProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draftIds, setDraftIds] = useState<string[]>(() =>
    pinnedIds.slice(0, MAX_PINNED),
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (sheetOpen) {
      setDraftIds(pinnedIds.slice(0, MAX_PINNED));
    }
  }, [sheetOpen, pinnedIds]);

  function toggleCategory(id: string) {
    setDraftIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= MAX_PINNED) {
        return prev;
      }
      return [...prev, id];
    });
  }

  async function handleSave() {
    setSaving(true);
    try {
      await onSavePinned(draftIds);
      setSheetOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section aria-label="Categorías fijadas" className="space-y-2">
      {summaries.length === 0 ? (
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full bg-white border border-[#E6E8EC] text-xs font-semibold text-[#111315] hover:bg-[#F4F5F7] shadow-2xs transition-executive cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-[#111315]" aria-hidden="true" />
            <span>Fijar categoría</span>
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5">
              <Pin className="h-3.5 w-3.5 text-[#111315]" aria-hidden="true" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#868C98]">
                Categorías fijadas
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="text-xs font-semibold text-[#111315] underline decoration-[#C4F82A] decoration-2 underline-offset-2 hover:opacity-80 cursor-pointer"
            >
              {summaries.length < MAX_PINNED ? '+ Fijar categoría' : 'Editar'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {summaries.map((item, idx) => {
              const Icon = getIcon(item.category.icon);
              const evalBudget = item.budgetEvaluation;
              const tone = pickPastelTone(idx);
              return (
                <Link
                  key={item.category.id}
                  to={`/movimientos${queryString}`}
                  className={`pastel-${tone} rounded-[22px] p-3.5 hover:brightness-[0.98] transition-executive flex flex-col gap-2.5 shadow-2xs`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-8 w-8 rounded-full bg-white text-[#111315] pastel-tile-badge flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(17,19,21,0.06)]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="text-xs font-semibold text-[#111315] pastel-tile-text truncate">
                        {item.category.name}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-[#111315]/70 pastel-tile-subtext shrink-0">
                      {item.expenseCount}{' '}
                      {item.expenseCount === 1 ? 'gasto' : 'gastos'}
                    </span>
                  </div>

                  <p
                    className="text-base font-display font-bold font-mono-tabular text-[#111315] pastel-tile-text"
                    aria-label={privacyMode ? 'Monto oculto' : undefined}
                  >
                    {privacyMode
                      ? MASKED_MONEY
                      : formatMoney(item.spentMinor, currency)}
                  </p>

                  {evalBudget ? (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-white/70 overflow-hidden">
                        <div
                          className={[
                            'h-full rounded-full',
                            evalBudget.status === 'exceeded'
                              ? 'bg-[#EF4444]'
                              : evalBudget.status === 'warning'
                                ? 'bg-[#D97706]'
                                : 'bg-[#141517]',
                          ].join(' ')}
                          style={{
                            width: `${Math.min(100, Math.max(0, evalBudget.pctUsed))}%`,
                          }}
                        />
                      </div>
                      <p className="text-[11px] text-[#111315]/75 pastel-tile-subtext font-mono-tabular">
                        {evalBudget.pctUsed.toFixed(0)}% del tope
                      </p>
                    </div>
                  ) : null}
                </Link>
              );
            })}
          </div>
        </>
      )}

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        size="lg"
        title="Categorías fijadas"
        description="Elige hasta 3 categorías para seguir su gasto mensual desde Inicio."
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#525866]">
            <span>{draftIds.length} / 3 seleccionadas</span>
            {draftIds.length > 0 ? (
              <button
                type="button"
                onClick={() => setDraftIds([])}
                className="font-semibold text-[#EF4444] hover:underline cursor-pointer"
              >
                Limpiar
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {activeCategories.map((cat) => {
              const selected = draftIds.includes(cat.id);
              const disabled = !selected && draftIds.length >= MAX_PINNED;
              const Icon = getIcon(cat.icon);
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => toggleCategory(cat.id)}
                  className={[
                    'flex items-center justify-between gap-2 min-h-11 rounded-2xl border px-3 py-2 text-left transition-executive cursor-pointer',
                    selected
                      ? 'border-[#141517] bg-[#C4F82A]/35 text-[#111315]'
                      : 'border-[#E6E8EC] bg-white text-[#111315] hover:bg-[#F4F5F7]',
                    disabled ? 'opacity-45 cursor-not-allowed' : '',
                  ].join(' ')}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="h-7 w-7 rounded-full bg-[#F4F5F7] text-[#111315] flex items-center justify-center shrink-0">
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="text-xs font-semibold truncate">
                      {cat.name}
                    </span>
                  </span>
                  {selected ? (
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E6E8EC]">
            <Button
              variant="secondary"
              size="md"
              onClick={() => setSheetOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </div>
      </Sheet>
    </section>
  );
}
