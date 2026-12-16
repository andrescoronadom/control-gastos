import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Trash2 } from 'lucide-react';
import { useDatabase } from '../../../app/database-context';
import { DomainValidationError } from '../../../application/errors';
import {
  createBudget,
  deleteBudget,
  updateBudget,
} from '../../../application/management/budget-service';
import type { Budget } from '../../../domain/models/budget';
import type { Category } from '../../../domain/models/category';
import type { CurrencyCode } from '../../../domain/models/common';
import type { ExpenseGroup } from '../../../domain/models/group';
import {
  formatMoney,
  minorToMaskedInput,
  parseMoneyInput,
} from '../../../domain/services/money';
import { todayYmd } from '../../../domain/services/period';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { MoneyInput } from '../ui/MoneyInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';

export interface BudgetFormSheetProps {
  open: boolean;
  budget: Budget | null;
  groups: ReadonlyArray<ExpenseGroup>;
  categories: ReadonlyArray<Category>;
  currency: CurrencyCode;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function BudgetFormSheet({
  open,
  budget,
  groups,
  categories,
  currency,
  onClose,
  onSaved,
}: BudgetFormSheetProps) {
  const { repos } = useDatabase();
  const isEditing = Boolean(budget);

  const [name, setName] = useState('');
  const [targetType, setTargetType] = useState<'group' | 'category'>('group');
  const [targetId, setTargetId] = useState('');
  const [periodType, setPeriodType] = useState<'monthly' | 'custom_range'>(
    'monthly',
  );
  const [startsOn, setStartsOn] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [limitText, setLimitText] = useState('');
  const [warnThresholdPct, setWarnThresholdPct] = useState('75');
  const [isActive, setIsActive] = useState(true);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;

    setFieldErrors({});
    setFormError(null);
    setConfirmDelete(false);

    if (budget) {
      setName(budget.name);
      setTargetType(budget.targetType);
      setTargetId(budget.targetId);
      setPeriodType(budget.periodType);
      setStartsOn(budget.startsOn ?? '');
      setEndsOn(budget.endsOn ?? '');
      setLimitText(minorToMaskedInput(budget.limitAmountMinor, currency));
      setWarnThresholdPct(String(budget.warnThresholdPct));
      setIsActive(budget.isActive);
      return;
    }

    setName('');
    setTargetType('group');
    setTargetId(groups[0]?.id ?? '');
    setPeriodType('monthly');
    const today = todayYmd();
    setStartsOn(today);
    setEndsOn(today);
    setLimitText('');
    setWarnThresholdPct('75');
    setIsActive(true);
  }, [open, budget, groups, currency]);

  const handleTargetTypeChange = (nextType: 'group' | 'category') => {
    setTargetType(nextType);
    if (nextType === 'group') {
      const stillValid = groups.some((g) => g.id === targetId);
      if (!stillValid) setTargetId(groups[0]?.id ?? '');
    } else {
      const stillValid = categories.some((c) => c.id === targetId);
      if (!stillValid) setTargetId(categories[0]?.id ?? '');
    }
  };

  const parsedLimitMinor = parseMoneyInput(limitText, currency);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    if (!parsedLimitMinor || parsedLimitMinor <= 0) {
      setFieldErrors({
        limitAmountMinor: 'Ingresa un monto límite mayor a cero.',
      });
      return;
    }

    const parsedWarn = Number.parseInt(warnThresholdPct, 10);

    setBusy(true);
    try {
      const payload = {
        name,
        targetType,
        targetId,
        periodType,
        startsOn: periodType === 'custom_range' ? startsOn : undefined,
        endsOn: periodType === 'custom_range' ? endsOn : undefined,
        limitAmountMinor: parsedLimitMinor,
        warnThresholdPct: Number.isFinite(parsedWarn) ? parsedWarn : 75,
        isActive,
      };

      if (budget) {
        await updateBudget(repos, budget.id, payload);
        onSaved(`Presupuesto "${name.trim()}" actualizado.`);
      } else {
        await createBudget(repos, payload);
        onSaved(`Presupuesto "${name.trim()}" creado.`);
      }
      onClose();
    } catch (error) {
      if (error instanceof DomainValidationError) {
        setFieldErrors(error.fieldErrors ?? {});
        setFormError(error.message);
      } else {
        setFormError('No se pudo guardar el presupuesto.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!budget) return;
    setBusy(true);
    try {
      await deleteBudget(repos, budget.id);
      setConfirmDelete(false);
      onSaved(`Presupuesto "${budget.name}" eliminado.`);
      onClose();
    } catch (error) {
      setConfirmDelete(false);
      setFormError(
        error instanceof Error
          ? error.message
          : 'No se pudo eliminar el presupuesto.',
      );
    } finally {
      setBusy(false);
    }
  };

  const targetOptions = targetType === 'group' ? groups : categories;

  return (
    <>
      <Sheet
        open={open}
        onClose={() => {
          if (!busy) onClose();
        }}
        size="lg"
        title={isEditing ? 'Editar presupuesto' : 'Nuevo presupuesto'}
        description="Define un tope de gasto por grupo o categoría con semáforo de alerta."
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-2.5 text-sm text-[#DC2626]"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <TextField
              label="Nombre del presupuesto"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Topes Emprendimiento o Restaurantes"
              error={fieldErrors.name}
              required
            />

            <SegmentedControl
              label="Controlar por"
              value={targetType}
              options={[
                { value: 'group', label: 'Grupo' },
                { value: 'category', label: 'Categoría' },
              ]}
              onChange={handleTargetTypeChange}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div className="space-y-1.5">
              <label
                htmlFor="budget-target-select"
                className="block text-xs font-medium text-[#475569]"
              >
                {targetType === 'group' ? 'Grupo objetivo' : 'Categoría objetivo'}
              </label>
              <select
                id="budget-target-select"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full min-h-11 md:min-h-10 rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0E6F55]/30 focus:border-[#0E6F55]"
              >
                {targetOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {fieldErrors.targetId ? (
                <p className="text-xs text-[#DC2626]">{fieldErrors.targetId}</p>
              ) : null}
            </div>

            <SegmentedControl
              label="Periodo"
              value={periodType}
              options={[
                { value: 'monthly', label: 'Mensual' },
                { value: 'custom_range', label: 'Rango personalizado' },
              ]}
              onChange={setPeriodType}
            />
          </div>

          {periodType === 'custom_range' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <TextField
                label="Fecha inicio"
                type="date"
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
                error={fieldErrors.startsOn}
                required
              />
              <TextField
                label="Fecha fin"
                type="date"
                value={endsOn}
                onChange={(e) => setEndsOn(e.target.value)}
                error={fieldErrors.endsOn}
                required
              />
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <MoneyInput
              label={`Monto límite (${currency})`}
              currency={currency}
              value={limitText}
              onValueChange={setLimitText}
              placeholder="0"
              helpText={
                parsedLimitMinor && parsedLimitMinor > 0
                  ? `Tope: ${formatMoney(parsedLimitMinor, currency)}`
                  : undefined
              }
              error={fieldErrors.limitAmountMinor}
              required
            />

            <TextField
              label="Umbral de alerta (%)"
              type="number"
              min={10}
              max={99}
              value={warnThresholdPct}
              onChange={(e) => setWarnThresholdPct(e.target.value)}
              helpText="Ámbar desde este porcentaje"
              error={fieldErrors.warnThresholdPct}
              required
            />
          </div>

          <label className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2 text-xs font-medium text-[#0F172A] cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded accent-[#0E6F55]"
            />
            <span>Presupuesto activo (visible en Inicio y Tableros)</span>
          </label>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            {isEditing ? (
              <Button
                type="button"
                variant="danger"
                size="md"
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="h-4 w-4 mr-1.5" aria-hidden="true" />
                Eliminar presupuesto
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={busy}
                onClick={onClose}
              >
                Cancelar
              </Button>
              <Button type="submit" size="md" disabled={busy}>
                {busy
                  ? 'Guardando...'
                  : isEditing
                    ? 'Guardar cambios'
                    : 'Crear presupuesto'}
              </Button>
            </div>
          </div>
        </form>
      </Sheet>

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar presupuesto"
        description={`¿Seguro que quieres eliminar "${budget?.name ?? ''}"? Los gastos registrados no se verán afectados.`}
        confirmLabel="Sí, eliminar"
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
