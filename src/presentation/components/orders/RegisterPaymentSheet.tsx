import {
  useEffect,
  useId,
  useMemo,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { AlertCircle, CheckCircle2, Paperclip } from 'lucide-react';
import { DomainValidationError } from '../../../application/errors';
import { registerOrderPayment } from '../../../application/orders/order-service';
import { useDatabase } from '../../../app/database-context';
import type { PaymentMethod } from '../../../domain/models/common';
import type { Order } from '../../../domain/models/order';
import type { CompressedImage } from '../../../domain/ports/media';
import { formatMoney, parseMoneyInput } from '../../../domain/services/money';
import { todayYmd } from '../../../domain/services/period';
import { PAYMENT_METHOD_OPTIONS } from '../../labels';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';

export interface RegisterPaymentSheetProps {
  open: boolean;
  order: Order | null;
  balanceDueMinor: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function RegisterPaymentSheet({
  open,
  order,
  balanceDueMinor,
  onClose,
  onSaved,
}: RegisterPaymentSheetProps) {
  const { repos, services } = useDatabase();
  const today = useMemo(() => todayYmd(), []);
  const receiptInputId = useId();

  const [amountText, setAmountText] = useState('');
  const [paidOn, setPaidOn] = useState(today);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transfer');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [compressedReceipt, setCompressedReceipt] =
    useState<CompressedImage | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmountText(balanceDueMinor > 0 ? String(balanceDueMinor) : '');
    setPaidOn(today);
    setPaymentMethod('transfer');
    setReference('');
    setNote('');
    setCompressedReceipt(null);
    setFieldErrors({});
    setFormError(null);
  }, [open, balanceDueMinor, today]);

  if (!order) {
    return null;
  }

  const parsedAmountMinor =
    parseMoneyInput(amountText, order.currency) ?? 0;

  async function handleAttachReceipt(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const compressed = await services.compressor.compress(file, {
        maxDimension: 1400,
        maxBytes: 350 * 1024,
      });
      setCompressedReceipt(compressed);
    } catch {
      setFormError('No se pudo procesar la imagen del comprobante.');
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!order) return;

    setBusy(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const result = await registerOrderPayment(
        repos,
        order.id,
        {
          amountMinor: parsedAmountMinor,
          paidOn,
          paymentMethod,
          reference,
          note,
        },
        {
          receiptCompressed: compressedReceipt ?? undefined,
          syncAdapter: services.orderSync,
        },
      );

      const msg = result.syncWarning
        ? `Pago guardado localmente (${result.syncWarning})`
        : 'Pago registrado correctamente';
      onSaved(msg);
      onClose();
    } catch (error) {
      if (error instanceof DomainValidationError) {
        setFieldErrors(error.fieldErrors ?? {});
        setFormError(error.message);
      } else {
        setFormError('No se pudo registrar el pago. Intenta de nuevo.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Registrar pago o anticipo"
      description={`${order.customerName} · ${order.orderNumber}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3 flex items-center justify-between">
          <span className="text-xs font-medium text-[#475569]">
            Saldo pendiente
          </span>
          <span className="text-base font-bold font-mono-tabular text-[#D97706]">
            {formatMoney(balanceDueMinor, order.currency)}
          </span>
        </div>

        {balanceDueMinor > 0 ? (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={() => setAmountText(String(balanceDueMinor))}
            >
              Saldo total
            </Button>
            <Button
              variant="secondary"
              size="md"
              fullWidth
              onClick={() =>
                setAmountText(String(Math.round(balanceDueMinor / 2)))
              }
            >
              50% anticipo
            </Button>
          </div>
        ) : null}

        {formError ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-3 text-xs text-[#DC2626]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="payment-amount"
            className="block text-xs font-medium text-[#475569]"
          >
            Monto del pago ({order.currency})
          </label>
          <input
            id="payment-amount"
            type="text"
            inputMode="numeric"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            className="w-full min-h-12 rounded-2xl bg-[#F8FAFC] border border-slate-300 px-4 text-xl font-bold font-mono-tabular text-[#0F172A] focus:outline-2 focus:outline-[#0E6F55]"
          />
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono-tabular font-semibold text-[#0E6F55]">
              = {formatMoney(parsedAmountMinor, order.currency)}
            </span>
            {fieldErrors.amountMinor ? (
              <span role="alert" className="text-[#DC2626] font-medium">
                {fieldErrors.amountMinor}
              </span>
            ) : null}
          </div>
        </div>

        <TextField
          label="Fecha de pago"
          type="date"
          value={paidOn}
          onChange={(e) => setPaidOn(e.target.value)}
          error={fieldErrors.paidOn}
        />

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[#475569]">
            Método de pago
          </span>
          <div
            role="radiogroup"
            aria-label="Método de pago del abono"
            className="flex flex-wrap gap-2"
          >
            {PAYMENT_METHOD_OPTIONS.map((opt) => {
              const selected = paymentMethod === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPaymentMethod(opt.value)}
                  className={[
                    'min-h-11 md:min-h-9 px-3 rounded-2xl text-xs font-medium border transition-executive cursor-pointer',
                    selected
                      ? 'bg-[#0E6F55] text-white border-[#0E6F55] font-semibold'
                      : 'bg-[#F8FAFC] text-[#475569] border-slate-200',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <TextField
            label="Referencia (opcional)"
            placeholder="Ej: Nequi #8821"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
          <TextField
            label="Nota (opcional)"
            placeholder="Ej: Anticipo 50%"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div>
          <input
            id={receiptInputId}
            type="file"
            accept="image/*,.jpg,.jpeg,.png,.webp"
            aria-label="Adjuntar comprobante"
            onClick={(e) => {
              e.currentTarget.value = '';
            }}
            onChange={handleAttachReceipt}
            className="sr-only"
          />
          <label
            htmlFor={receiptInputId}
            className="inline-flex items-center justify-center gap-2 min-h-11 md:min-h-9 w-full px-4 text-sm rounded-2xl bg-white text-[#0F172A] border border-slate-300 hover:bg-slate-50 font-medium shadow-2xs transition-executive cursor-pointer select-none"
          >
            {compressedReceipt ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-[#059669]" aria-hidden="true" />
                <span>
                  Comprobante adjunto (
                  {Math.round(compressedReceipt.sizeBytes / 1024)} KB)
                </span>
              </>
            ) : (
              <>
                <Paperclip className="h-4 w-4" aria-hidden="true" />
                <span>Adjuntar comprobante (opcional)</span>
              </>
            )}
          </label>
        </div>

        <Button
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          disabled={busy}
        >
          {busy ? 'Guardando...' : 'Guardar Pago'}
        </Button>
      </form>
    </Sheet>
  );
}
