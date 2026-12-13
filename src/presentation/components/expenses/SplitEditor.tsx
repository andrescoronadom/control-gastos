import { Plus, Trash2 } from 'lucide-react';
import type { Category } from '../../../domain/models/category';
import type { CurrencyCode } from '../../../domain/models/common';
import type { ExpenseAllocation } from '../../../domain/models/expense';
import type { ExpenseGroup } from '../../../domain/models/group';
import { createId } from '../../../domain/services/id';
import {
  formatMoney,
  minorToMajor,
  parseMoneyInput,
} from '../../../domain/services/money';
import { validateAllocations } from '../../../domain/services/split-validator';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatusBadge } from '../ui/StatusBadge';
import { TextField } from '../ui/TextField';

export interface SplitDraftRow {
  id: string;
  groupId: string;
  categoryId: string;
  amountText: string;
  memo: string;
}

export interface SplitEditorProps {
  totalAmountMinor: number;
  currency: CurrencyCode;
  groups: ReadonlyArray<ExpenseGroup>;
  categories: ReadonlyArray<Category>;
  rows: ReadonlyArray<SplitDraftRow>;
  onChange: (rows: SplitDraftRow[]) => void;
  error?: string;
}

export function seedSplitRows(params: {
  totalAmountMinor: number;
  currency: CurrencyCode;
  currentGroupId: string;
  currentCategoryId: string;
  groups: ReadonlyArray<ExpenseGroup>;
  categories: ReadonlyArray<Category>;
}): SplitDraftRow[] {
  const {
    totalAmountMinor,
    currency,
    currentGroupId,
    currentCategoryId,
    groups,
    categories,
  } = params;

  const firstGroup = currentGroupId || groups[0]?.id || '';
  const secondGroup =
    groups.find((g) => g.id !== firstGroup)?.id ?? firstGroup;
  const firstCat = currentCategoryId || categories[0]?.id || '';
  const secondCat =
    categories.find((c) => c.id !== firstCat)?.id ?? firstCat;

  const half =
    totalAmountMinor > 1 ? Math.floor(totalAmountMinor / 2) : totalAmountMinor;
  const rest = Math.max(0, totalAmountMinor - half);

  return [
    {
      id: createId(),
      groupId: firstGroup,
      categoryId: firstCat,
      amountText:
        half > 0 ? String(minorToMajor(half, currency)) : '',
      memo: '',
    },
    {
      id: createId(),
      groupId: secondGroup,
      categoryId: secondCat,
      amountText:
        rest > 0 ? String(minorToMajor(rest, currency)) : '',
      memo: '',
    },
  ];
}

export function allocationsToSplitDraftRows(
  allocations: ReadonlyArray<ExpenseAllocation>,
  currency: CurrencyCode,
): SplitDraftRow[] {
  return allocations.map((alloc) => ({
    id: alloc.id || createId(),
    groupId: alloc.groupId,
    categoryId: alloc.categoryId,
    amountText: String(minorToMajor(alloc.amountMinor, currency)),
    memo: alloc.memo ?? '',
  }));
}

export function parseSplitRows(
  rows: ReadonlyArray<SplitDraftRow>,
  currency: CurrencyCode,
) {
  return rows.map((row) => ({
    groupId: row.groupId,
    categoryId: row.categoryId,
    amountMinor: parseMoneyInput(row.amountText, currency) ?? 0,
    memo: row.memo.trim() || undefined,
  }));
}

export function SplitEditor({
  totalAmountMinor,
  currency,
  groups,
  categories,
  rows,
  onChange,
  error,
}: SplitEditorProps) {
  const parsed = parseSplitRows(rows, currency);
  const validation = validateAllocations(totalAmountMinor, parsed);

  const updateRow = (id: string, patch: Partial<SplitDraftRow>) => {
    onChange(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    const defaultGroup = groups[0]?.id ?? '';
    const defaultCat = categories[0]?.id ?? '';
    const fillAmount =
      validation.diffMinor > 0
        ? String(minorToMajor(validation.diffMinor, currency))
        : '';
    onChange([
      ...rows,
      {
        id: createId(),
        groupId: defaultGroup,
        categoryId: defaultCat,
        amountText: fillAmount,
        memo: '',
      },
    ]);
  };

  const removeRow = (id: string) => {
    if (rows.length <= 2) return;
    onChange(rows.filter((r) => r.id !== id));
  };

  const fillMissingOnLastRow = () => {
    if (validation.diffMinor <= 0 || rows.length === 0) return;
    const last = rows[rows.length - 1];
    const currentMinor = parseMoneyInput(last.amountText, currency) ?? 0;
    const nextMinor = currentMinor + validation.diffMinor;
    updateRow(last.id, {
      amountText: String(minorToMajor(nextMinor, currency)),
    });
  };

  return (
    <Card className="space-y-3 border-emerald-200/80">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#0F172A]">
            División de factura ({rows.length} líneas)
          </h3>
          <p className="text-xs text-[#64748B]">
            Reparte el total exacto entre grupos o categorías sin duplicar el
            gasto.
          </p>
        </div>

        {validation.ok ? (
          <StatusBadge tone="success" label="Suma exacta" />
        ) : validation.diffMinor > 0 ? (
          <StatusBadge
            tone="warning"
            label={`Falta ${formatMoney(validation.diffMinor, currency)}`}
          />
        ) : (
          <StatusBadge
            tone="danger"
            label={`Excede ${formatMoney(Math.abs(validation.diffMinor), currency)}`}
          />
        )}
      </div>

      <div className="space-y-3">
        {rows.map((row, index) => (
          <div
            key={row.id}
            className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#475569]">
                Línea #{index + 1}
              </span>
              {rows.length > 2 ? (
                <button
                  type="button"
                  aria-label={`Quitar línea ${index + 1}`}
                  onClick={() => removeRow(row.id)}
                  className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-xl text-[#DC2626] hover:bg-red-50 transition-executive cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label
                  htmlFor={`split-group-${row.id}`}
                  className="block text-xs font-medium text-[#475569]"
                >
                  Grupo
                </label>
                <select
                  id={`split-group-${row.id}`}
                  value={row.groupId}
                  onChange={(e) =>
                    updateRow(row.id, { groupId: e.target.value })
                  }
                  className="w-full min-h-11 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-[#0F172A] focus:outline-2 focus:outline-[#0E6F55]"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor={`split-category-${row.id}`}
                  className="block text-xs font-medium text-[#475569]"
                >
                  Categoría
                </label>
                <select
                  id={`split-category-${row.id}`}
                  value={row.categoryId}
                  onChange={(e) =>
                    updateRow(row.id, { categoryId: e.target.value })
                  }
                  className="w-full min-h-11 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-[#0F172A] focus:outline-2 focus:outline-[#0E6F55]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <TextField
                label={`Monto (${currency})`}
                inputMode="numeric"
                value={row.amountText}
                onChange={(e) =>
                  updateRow(row.id, { amountText: e.target.value })
                }
                placeholder="0"
              />
              <TextField
                label="Nota de línea (opcional)"
                value={row.memo}
                onChange={(e) => updateRow(row.id, { memo: e.target.value })}
                placeholder="Ej: Harina y azúcar"
              />
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#EDF1F7] px-3.5 py-2.5 text-xs">
        <span className="text-[#475569]">
          Asignado:{' '}
          <strong className="font-mono-tabular text-[#0F172A]">
            {formatMoney(validation.sumMinor, currency)}
          </strong>{' '}
          / {formatMoney(totalAmountMinor, currency)}
        </span>

        {validation.diffMinor > 0 ? (
          <button
            type="button"
            onClick={fillMissingOnLastRow}
            className="font-semibold text-[#0E6F55] hover:underline cursor-pointer"
          >
            Completar faltante en última línea
          </button>
        ) : null}
      </div>

      {error || (!validation.ok && validation.errors[0]) ? (
        <p role="alert" className="text-xs font-medium text-[#DC2626]">
          {error ?? validation.errors[0]}
        </p>
      ) : null}

      <Button type="button" variant="secondary" size="md" onClick={addRow}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        <span>Agregar línea</span>
      </Button>
    </Card>
  );
}
