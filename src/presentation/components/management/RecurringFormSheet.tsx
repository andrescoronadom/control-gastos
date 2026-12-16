import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Trash2 } from 'lucide-react';
import { useDatabase } from '../../../app/database-context';
import { DomainValidationError } from '../../../application/errors';
import {
  createRecurringTemplate,
  deleteRecurringTemplate,
  updateRecurringTemplate,
} from '../../../application/management/recurring-service';
import type { Category } from '../../../domain/models/category';
import type { CurrencyCode, PaymentMethod } from '../../../domain/models/common';
import type { ExpenseGroup } from '../../../domain/models/group';
import type { RecurringTemplate } from '../../../domain/models/settings';
import {
  formatMoney,
  minorToMaskedInput,
  parseMoneyInput,
} from '../../../domain/services/money';
import { todayYmd } from '../../../domain/services/period';
import { RECURRING_FREQUENCY_LABELS } from '../../../domain/services/recurring-schedule';
import { PAYMENT_METHOD_OPTIONS } from '../../labels';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { MoneyInput } from '../ui/MoneyInput';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';
import {
  ADMIN_CHECKBOX_CARD_CLASS,
  ADMIN_ERROR_BANNER_CLASS,
  ADMIN_SELECT_CLASS,
  AdminFormFooter,
} from './AdminFormFooter';

export interface RecurringFormSheetProps {
  open: boolean;
  template: RecurringTemplate | null;
  groups: ReadonlyArray<ExpenseGroup>;
  categories: ReadonlyArray<Category>;
  currency: CurrencyCode;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const FREQUENCY_OPTIONS: Array<{
  value: RecurringTemplate['frequency'];
  label: string;
}> = [
  { value: 'weekly', label: RECURRING_FREQUENCY_LABELS.weekly },
  { value: 'biweekly', label: RECURRING_FREQUENCY_LABELS.biweekly },
  { value: 'monthly', label: RECURRING_FREQUENCY_LABELS.monthly },
  { value: 'yearly', label: RECURRING_FREQUENCY_LABELS.yearly },
];

export function RecurringFormSheet({
  open,
  template,
  groups,
  categories,
  currency,
  onClose,
  onSaved,
}: RecurringFormSheetProps) {
  const { repos } = useDatabase();
  const isEditing = Boolean(template);

  const [title, setTitle] = useState('');
  const [merchant, setMerchant] = useState('');
  const [amountText, setAmountText] = useState('');
  const [groupId, setGroupId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transfer');
  const [frequency, setFrequency] =
    useState<RecurringTemplate['frequency']>('monthly');
  const [nextDueOn, setNextDueOn] = useState('');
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

    if (template) {
      setTitle(template.title);
      setMerchant(template.merchant);
      setAmountText(minorToMaskedInput(template.amountMinor, currency));
      setGroupId(template.groupId);
      setCategoryId(template.categoryId);
      setPaymentMethod(template.paymentMethod);
      setFrequency(template.frequency);
      setNextDueOn(template.nextDueOn);
      setIsActive(template.isActive);
      return;
    }

    setTitle('');
    setMerchant('');
    setAmountText('');
    setGroupId(groups[0]?.id ?? '');
    setCategoryId(categories[0]?.id ?? '');
    setPaymentMethod('transfer');
    setFrequency('monthly');
    setNextDueOn(todayYmd());
    setIsActive(true);
  }, [open, template, groups, categories, currency]);

  const parsedAmountMinor = parseMoneyInput(amountText, currency);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);

    if (!parsedAmountMinor || parsedAmountMinor <= 0) {
      setFieldErrors({ amountMinor: 'Ingresa un monto mayor a cero.' });
      return;
    }

    setBusy(true);
    try {
      const payload = {
        title,
        merchant,
        amountMinor: parsedAmountMinor,
        groupId,
        categoryId,
        paymentMethod,
        frequency,
        nextDueOn,
        isActive,
      };

      if (template) {
        await updateRecurringTemplate(repos, template.id, payload);
        onSaved(`Gasto recurrente "${title.trim()}" actualizado.`);
      } else {
        await createRecurringTemplate(repos, payload);
        onSaved(`Gasto recurrente "${title.trim()}" creado.`);
      }
      onClose();
    } catch (error) {
      if (error instanceof DomainValidationError) {
        setFieldErrors(error.fieldErrors ?? {});
        setFormError(error.message);
      } else {
        setFormError('No se pudo guardar la plantilla recurrente.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!template) return;
    setBusy(true);
    try {
      await deleteRecurringTemplate(repos, template.id);
      setConfirmDelete(false);
      onSaved(`Plantilla "${template.title}" eliminada.`);
      onClose();
    } catch (error) {
      setConfirmDelete(false);
      setFormError(
        error instanceof Error
          ? error.message
          : 'No se pudo eliminar la plantilla.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={() => {
          if (!busy) onClose();
        }}
        size="lg"
        title={isEditing ? 'Editar gasto recurrente' : 'Nuevo gasto recurrente'}
        description="Registra tus pagos fijos en un toque cuando se acerque la fecha."
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          {formError ? (
            <div role="alert" className={ADMIN_ERROR_BANNER_CLASS}>
              <AlertCircle
                className="h-4 w-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextField
              label="Nombre del gasto fijo"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej: Internet taller, Arriendo, Plan celular"
              error={fieldErrors.title}
              required
            />

            <TextField
              label="Comercio o proveedor"
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="Ej: Movistar, Inmobiliaria"
              error={fieldErrors.merchant}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <MoneyInput
              label={`Monto estimado (${currency})`}
              currency={currency}
              value={amountText}
              onValueChange={setAmountText}
              placeholder="0"
              helpText={
                parsedAmountMinor && parsedAmountMinor > 0
                  ? formatMoney(parsedAmountMinor, currency)
                  : undefined
              }
              error={fieldErrors.amountMinor}
              required
            />

            <TextField
              label="Próxima fecha de cobro"
              type="date"
              value={nextDueOn}
              onChange={(e) => setNextDueOn(e.target.value)}
              error={fieldErrors.nextDueOn}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label
                htmlFor="rec-group-select"
                className="block text-xs font-medium text-[#525866]"
              >
                Grupo
              </label>
              <select
                id="rec-group-select"
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className={ADMIN_SELECT_CLASS}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="rec-category-select"
                className="block text-xs font-medium text-[#525866]"
              >
                Categoría
              </label>
              <select
                id="rec-category-select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className={ADMIN_SELECT_CLASS}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <SegmentedControl
              label="Frecuencia"
              value={frequency}
              options={FREQUENCY_OPTIONS}
              onChange={setFrequency}
            />

            <div className="space-y-1.5">
              <label
                htmlFor="rec-payment-select"
                className="block text-xs font-medium text-[#525866]"
              >
                Método de pago habitual
              </label>
              <select
                id="rec-payment-select"
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
                className={ADMIN_SELECT_CLASS}
              >
                {PAYMENT_METHOD_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className={ADMIN_CHECKBOX_CARD_CLASS}>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded accent-[#141517]"
            />
            <span>Recordatorio activo</span>
          </label>

          <AdminFormFooter
            onCancel={onClose}
            busy={busy}
            submitLabel={
              busy
                ? 'Guardando...'
                : isEditing
                  ? 'Guardar cambios'
                  : 'Crear plantilla'
            }
            leftActions={
              isEditing ? (
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  disabled={busy}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Eliminar plantilla</span>
                </Button>
              ) : null
            }
          />
        </form>
      </Sheet>

      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar gasto recurrente"
        description={`¿Seguro que quieres eliminar "${template?.title ?? ''}"? Los gastos ya registrados anteriormente se conservarán.`}
        confirmLabel="Sí, eliminar"
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </>
  );
}
