import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  PiggyBank,
  Repeat,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { DomainValidationError } from '../../../application/errors';
import {
  createIncome,
  updateIncome,
} from '../../../application/incomes/income-service';
import { useDatabase } from '../../../app/database-context';
import type { CurrencyCode, PaymentMethod } from '../../../domain/models/common';
import { INCOME_SOURCE_CHIPS, type Income } from '../../../domain/models/income';
import type { RecurringTemplate } from '../../../domain/models/settings';
import {
  computeSavedAmountFromPct,
  computeSavedPctFromAmount,
} from '../../../domain/services/income-summary';
import {
  formatMoney,
  minorToMaskedInput,
  parseMoneyInput,
} from '../../../domain/services/money';
import { addDaysYmd, todayYmd } from '../../../domain/services/period';
import { RECURRING_FREQUENCY_LABELS } from '../../../domain/services/recurring-schedule';
import { useIncomePockets } from '../../hooks/useIncomePockets';
import { useSettings } from '../../hooks/useSettings';
import { PAYMENT_METHOD_OPTIONS } from '../../labels';
import { useFilterStore } from '../../state/filter-store';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { MoneyInput } from '../ui/MoneyInput';
import { TextField } from '../ui/TextField';
import { getIcon } from '../ui/icon-registry';

export interface IncomeFormProps {
  editingIncome?: Income;
  onSaved?: (income: Income) => void;
}

const CURRENCY_OPTIONS: CurrencyCode[] = ['COP', 'USD', 'MXN', 'EUR'];
const FREQUENCIES: Array<RecurringTemplate['frequency']> = [
  'weekly',
  'biweekly',
  'monthly',
  'yearly',
];

export function IncomeForm({ editingIncome, onSaved }: IncomeFormProps) {
  const isEditing = Boolean(editingIncome);
  const { repos } = useDatabase();
  const { settings } = useSettings();
  const { activePockets, defaultPocket } = useIncomePockets();
  const { buildQueryString } = useFilterStore();

  const today = useMemo(() => todayYmd(), []);
  const yesterday = useMemo(() => addDaysYmd(today, -1), [today]);

  const [amountText, setAmountText] = useState(
    editingIncome
      ? minorToMaskedInput(editingIncome.amountMinor, editingIncome.currency)
      : '',
  );
  const [currency, setCurrency] = useState<CurrencyCode>(
    editingIncome?.currency ?? settings.baseCurrency,
  );
  const [title, setTitle] = useState(editingIncome?.title ?? '');
  const [sourceTag, setSourceTag] = useState(editingIncome?.sourceTag ?? '');
  const [occurredOn, setOccurredOn] = useState(editingIncome?.occurredOn ?? today);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editingIncome?.paymentMethod ?? 'transfer',
  );
  const [incomePocketId, setIncomePocketId] = useState<string>(
    editingIncome?.incomePocketId ?? '',
  );
  const [note, setNote] = useState(editingIncome?.note ?? '');

  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(editingIncome && editingIncome.savedAmountMinor > 0),
  );
  const [savedPctText, setSavedPctText] = useState(
    editingIncome?.savedPct ? String(editingIncome.savedPct) : '',
  );
  const [savedAmountText, setSavedAmountText] = useState(
    editingIncome?.savedAmountMinor
      ? minorToMaskedInput(editingIncome.savedAmountMinor, editingIncome.currency)
      : '',
  );
  const [repeatEnabled, setRepeatEnabled] = useState(false);
  const [repeatFrequency, setRepeatFrequency] =
    useState<RecurringTemplate['frequency']>('monthly');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedIncome, setSavedIncome] = useState<Income | null>(null);

  useEffect(() => {
    if (!editingIncome && currency !== settings.baseCurrency && !amountText) {
      setCurrency(settings.baseCurrency);
    }
  }, [editingIncome, settings.baseCurrency, currency, amountText]);

  useEffect(() => {
    if (!editingIncome && !incomePocketId && defaultPocket) {
      setIncomePocketId(defaultPocket.id);
    }
  }, [editingIncome, incomePocketId, defaultPocket]);

  const parsedAmountMinor = useMemo(
    () => parseMoneyInput(amountText, currency) ?? 0,
    [amountText, currency],
  );
  const parsedSavedAmountMinor = useMemo(
    () => parseMoneyInput(savedAmountText, currency) ?? 0,
    [savedAmountText, currency],
  );

  function handleAmountChange(nextText: string) {
    setAmountText(nextText);
    const nextAmount = parseMoneyInput(nextText, currency) ?? 0;
    const pctNum = Number.parseFloat(savedPctText.replace(',', '.'));
    if (savedPctText.trim() && Number.isFinite(pctNum) && nextAmount > 0) {
      const nextSaved = computeSavedAmountFromPct(nextAmount, pctNum);
      setSavedAmountText(minorToMaskedInput(nextSaved, currency));
    }
  }

  function handlePctChange(nextPctText: string) {
    setSavedPctText(nextPctText);
    const pctNum = Number.parseFloat(nextPctText.replace(',', '.'));
    if (!nextPctText.trim() || !Number.isFinite(pctNum) || pctNum <= 0) {
      setSavedAmountText('');
      return;
    }
    if (parsedAmountMinor > 0) {
      const computed = computeSavedAmountFromPct(parsedAmountMinor, pctNum);
      setSavedAmountText(minorToMaskedInput(computed, currency));
    }
  }

  function handleSavedAmountChange(nextSavedText: string) {
    setSavedAmountText(nextSavedText);
    const nextSaved = parseMoneyInput(nextSavedText, currency) ?? 0;
    if (!nextSavedText.trim() || nextSaved <= 0 || parsedAmountMinor <= 0) {
      setSavedPctText('');
      return;
    }
    const pct = computeSavedPctFromAmount(parsedAmountMinor, nextSaved);
    setSavedPctText(pct > 0 ? String(pct) : '');
  }

  function handlePickChip(chipTag: string, chipLabel: string) {
    setSourceTag(chipTag);
    if (!title.trim() || INCOME_SOURCE_CHIPS.some((c) => c.label === title.trim())) {
      setTitle(chipLabel);
    }
  }

  function handleResetNew() {
    setSavedIncome(null);
    setAmountText('');
    setTitle('');
    setSourceTag('');
    setNote('');
    setSavedPctText('');
    setSavedAmountText('');
    setRepeatEnabled(false);
    setFieldErrors({});
    setFormError(null);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFieldErrors({});
    setFormError(null);

    const parsedPct = Number.parseFloat(savedPctText.replace(',', '.'));
    const payload = {
      amountMinor: parsedAmountMinor,
      currency,
      occurredOn,
      title: title.trim() || INCOME_SOURCE_CHIPS.find((c) => c.tag === sourceTag)?.label || '',
      sourceTag: sourceTag || undefined,
      incomePocketId: incomePocketId || undefined,
      paymentMethod,
      savedAmountMinor: parsedSavedAmountMinor,
      savedPct:
        savedPctText.trim() && Number.isFinite(parsedPct) ? parsedPct : undefined,
      note,
      repeatFrequency: !isEditing && repeatEnabled ? repeatFrequency : undefined,
    };

    try {
      if (isEditing && editingIncome) {
        const updated = await updateIncome(repos, editingIncome.id, payload, {
          today,
        });
        if (onSaved) {
          onSaved(updated);
        } else {
          setSavedIncome(updated);
        }
      } else {
        const { income } = await createIncome(repos, payload, { today });
        if (onSaved) {
          onSaved(income);
        } else {
          setSavedIncome(income);
        }
      }
    } catch (error) {
      if (error instanceof DomainValidationError) {
        setFieldErrors(error.fieldErrors ?? {});
        setFormError(error.message);
      } else {
        setFormError('No se pudo guardar el ingreso. Intenta de nuevo.');
      }
    } finally {
      setBusy(false);
    }
  }

  const query = buildQueryString();

  if (savedIncome) {
    return (
      <Card className="py-8 px-5 text-center space-y-5">
        <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-50 text-[#059669] flex items-center justify-center">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-[#0F172A]">Ingreso guardado</h3>
          <p className="text-2xl font-bold font-mono-tabular text-[#059669]">
            +{formatMoney(savedIncome.amountMinor, savedIncome.currency)}
          </p>
          <p className="text-sm text-[#475569]">{savedIncome.title}</p>
          {savedIncome.savedAmountMinor > 0 ? (
            <p className="text-xs font-medium text-[#0E6F55] font-mono-tabular">
              Ahorro apartado: {formatMoney(savedIncome.savedAmountMinor, savedIncome.currency)}
              {savedIncome.savedPct ? ` (${savedIncome.savedPct}%)` : ''}
            </p>
          ) : null}
        </div>

        <div className="space-y-2.5 pt-2">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={handleResetNew}
          >
            Registrar otro ingreso
          </Button>
          <div className="grid grid-cols-2 gap-2.5">
            <Link to={`/ingresos/${savedIncome.id}${query}`} className="block">
              <Button variant="secondary" size="md" fullWidth>
                Ver detalle
              </Button>
            </Link>
            <Link to={`/${query}`} className="block">
              <Button variant="secondary" size="md" fullWidth>
                Volver al inicio
              </Button>
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-24">
      {formError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      ) : null}

      {/* 1. Monto + Divisa */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="income-amount"
            className="text-xs font-medium text-[#475569]"
          >
            Monto del ingreso ({currency})
          </label>
          <select
            aria-label="Divisa del ingreso"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            className="min-h-8 rounded-xl bg-[#F8FAFC] border border-slate-200 px-2.5 text-xs font-semibold text-[#0F172A] focus:outline-2 focus:outline-[#0E6F55]"
          >
            {CURRENCY_OPTIONS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <MoneyInput
          id="income-amount"
          aria-label={`Monto del ingreso (${currency})`}
          currency={currency}
          variant="hero"
          value={amountText}
          onValueChange={handleAmountChange}
          error={fieldErrors.amountMinor}
        />

        <div className="flex items-center justify-end gap-2 text-xs">
          <span className="font-mono-tabular font-semibold text-[#059669]">
            + {formatMoney(parsedAmountMinor, currency)}
          </span>
        </div>
      </Card>

      {/* 2. Origen / ¿De qué es? */}
      <Card className="space-y-3">
        <TextField
          label="¿De qué es?"
          placeholder="Ej: Sueldo, Freelance, Venta directa..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          error={fieldErrors.title}
        />

        <div className="flex flex-wrap gap-2" role="group" aria-label="Tipos rápidos de ingreso">
          {INCOME_SOURCE_CHIPS.map((chip) => {
            const selected = sourceTag === chip.tag;
            return (
              <button
                key={chip.tag}
                type="button"
                onClick={() => handlePickChip(chip.tag, chip.label)}
                className={[
                  'min-h-9 px-3.5 rounded-full text-xs font-medium border transition-executive cursor-pointer',
                  selected
                    ? 'bg-[#141517] text-white border-[#141517] font-semibold'
                    : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC] hover:text-[#111315]',
                ].join(' ')}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* 3. Fecha */}
      <Card className="space-y-2">
        <label
          htmlFor="income-date"
          className="block text-xs font-medium text-[#525866]"
        >
          Fecha del ingreso
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setOccurredOn(today)}
            className={[
              'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs font-medium border transition-executive cursor-pointer',
              occurredOn === today
                ? 'bg-[#141517] text-white border-[#141517] font-semibold'
                : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC]',
            ].join(' ')}
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => setOccurredOn(yesterday)}
            className={[
              'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs font-medium border transition-executive cursor-pointer',
              occurredOn === yesterday
                ? 'bg-[#141517] text-white border-[#141517] font-semibold'
                : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC]',
            ].join(' ')}
          >
            Ayer
          </button>
          <input
            id="income-date"
            type="date"
            max={today}
            value={occurredOn}
            onChange={(e) => setOccurredOn(e.target.value)}
            className="flex-1 min-h-11 md:min-h-9 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3 text-sm font-mono-tabular text-[#111315] focus:bg-white focus:outline-2 focus:outline-[#141517]"
          />
        </div>
        {fieldErrors.occurredOn ? (
          <p role="alert" className="text-xs text-[#EF4444] font-medium">
            {fieldErrors.occurredOn}
          </p>
        ) : null}
      </Card>

      {/* 4. Análisis de ingresos (Bolsas) */}
      <Card className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#525866]">
            Análisis de ingresos
          </span>
          <Link
            to="/perfil/bolsas"
            className="text-xs font-semibold text-[#111315] underline decoration-[#C4F82A] decoration-2 underline-offset-2"
          >
            Administrar
          </Link>
        </div>
        <div
          role="radiogroup"
          aria-label="Análisis de ingresos"
          className="flex flex-wrap gap-2"
        >
          <button
            type="button"
            role="radio"
            aria-checked={incomePocketId === ''}
            onClick={() => setIncomePocketId('')}
            className={[
              'min-h-10 md:min-h-9 px-3.5 rounded-full text-xs font-medium border transition-executive cursor-pointer',
              incomePocketId === ''
                ? 'bg-[#141517] text-white border-[#141517] font-semibold'
                : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC] hover:text-[#111315]',
            ].join(' ')}
          >
            Sin bolsa
          </button>
          {activePockets.map((pocket) => {
            const Icon = getIcon(pocket.icon);
            const selected = incomePocketId === pocket.id;
            return (
              <button
                key={pocket.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setIncomePocketId(pocket.id)}
                className={[
                  'inline-flex items-center gap-1.5 min-h-10 md:min-h-9 px-3.5 rounded-full text-xs font-medium border transition-executive cursor-pointer',
                  selected
                    ? 'bg-[#C4F82A]/35 border-[#141517] text-[#111315] font-semibold'
                    : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC] hover:text-[#111315]',
                ].join(' ')}
              >
                <Icon
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: selected ? '#111315' : pocket.color }}
                  aria-hidden="true"
                />
                <span>{pocket.name}</span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* 5. Método de cobro */}
      <Card className="space-y-2">
        <span className="block text-xs font-medium text-[#525866]">
          Medio de cobro
        </span>
        <div role="radiogroup" aria-label="Medio de cobro" className="flex flex-wrap gap-2">
          {PAYMENT_METHOD_OPTIONS.map((option) => {
            const selected = paymentMethod === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setPaymentMethod(option.value)}
                className={[
                  'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs sm:text-sm font-medium border transition-executive cursor-pointer',
                  selected
                    ? 'bg-[#141517] text-white border-[#141517] font-semibold'
                    : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC] hover:text-[#111315]',
                ].join(' ')}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* 6. Bloque opcional colapsable: Ahorro de este ingreso & Repetir */}
      <Card className="space-y-3">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          aria-expanded={showAdvanced}
          className="flex w-full items-center justify-between gap-2 text-left cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#111315]">
            <PiggyBank className="h-4 w-4 text-[#16A34A]" aria-hidden="true" />
            <span>Ahorro de este ingreso y recurrencia (opcional)</span>
          </span>
          {showAdvanced ? (
            <ChevronUp className="h-4 w-4 text-[#868C98]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#868C98]" aria-hidden="true" />
          )}
        </button>

        {showAdvanced ? (
          <div className="space-y-3 pt-2 border-t border-[#E6E8EC]">
            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="Porcentaje (%)"
                type="text"
                inputMode="decimal"
                placeholder="0"
                className="text-right font-mono-tabular"
                value={savedPctText}
                onChange={(e) => handlePctChange(e.target.value)}
              />
              <MoneyInput
                label={`Monto ahorro (${currency})`}
                currency={currency}
                value={savedAmountText}
                onValueChange={handleSavedAmountChange}
                error={fieldErrors.savedAmountMinor}
              />
            </div>

            {!isEditing ? (
              <div className="space-y-2 pt-1">
                <label className="flex items-center justify-between gap-3 min-h-11 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3.5 cursor-pointer select-none">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#111315]">
                    <Repeat className="h-4 w-4 text-[#111315]" aria-hidden="true" />
                    <span>Repetir ingreso periódicamente</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={repeatEnabled}
                    onChange={(e) => setRepeatEnabled(e.target.checked)}
                    className="h-4 w-4 accent-[#141517]"
                  />
                </label>

                {repeatEnabled ? (
                  <div className="flex flex-wrap gap-2">
                    {FREQUENCIES.map((freq) => {
                      const active = repeatFrequency === freq;
                      return (
                        <button
                          key={freq}
                          type="button"
                          onClick={() => setRepeatFrequency(freq)}
                          className={[
                            'min-h-9 px-3 rounded-full text-xs font-medium border cursor-pointer',
                            active
                              ? 'bg-[#141517] text-white border-[#141517]'
                              : 'bg-white text-[#525866] border-[#E6E8EC]',
                          ].join(' ')}
                        >
                          {RECURRING_FREQUENCY_LABELS[freq]}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </Card>

      {/* 7. Nota */}
      <Card>
        <TextField
          label="Nota (opcional)"
          placeholder="Ej: Pago quincena diciembre o cliente directo"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={fieldErrors.note}
        />
      </Card>

      <div className="fixed bottom-16 md:bottom-0 inset-x-0 md:pl-64 z-20 border-t border-slate-200 bg-white/95 backdrop-blur px-4 py-3">
        <div className="mx-auto max-w-4xl">
          <Button type="submit" variant="primary" size="lg" fullWidth disabled={busy}>
            {busy
              ? 'Guardando...'
              : isEditing
                ? 'Guardar cambios'
                : 'Guardar Ingreso'}
          </Button>
        </div>
      </div>
    </form>
  );
}
