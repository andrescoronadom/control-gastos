import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Paperclip,
  Truck,
  X,
} from 'lucide-react';
import { DomainValidationError } from '../../../application/errors';
import { registerOrderPayment } from '../../../application/orders/order-service';
import { useDatabase } from '../../../app/database-context';
import type { PaymentMethod } from '../../../domain/models/common';
import type { Order } from '../../../domain/models/order';
import type { CompressedImage } from '../../../domain/ports/media';
import {
  formatMoney,
  minorToMaskedInput,
  parseMoneyInput,
} from '../../../domain/services/money';
import { todayYmd } from '../../../domain/services/period';
import { useIncomePockets } from '../../hooks/useIncomePockets';
import { PAYMENT_METHOD_OPTIONS } from '../../labels';
import { LiveCameraSheet } from '../receipts/LiveCameraSheet';
import { Button } from '../ui/Button';
import { MoneyInput } from '../ui/MoneyInput';
import { Sheet } from '../ui/Sheet';
import { TextField } from '../ui/TextField';

export interface RegisterPaymentSheetProps {
  open: boolean;
  order: Order | null;
  balanceDueMinor: number;
  paidDeliveryFeeMinor?: number;
  onClose: () => void;
  onSaved: (message: string) => void;
}

export function RegisterPaymentSheet({
  open,
  order,
  balanceDueMinor,
  paidDeliveryFeeMinor = 0,
  onClose,
  onSaved,
}: RegisterPaymentSheetProps) {
  const { repos, services } = useDatabase();
  const { activePockets, defaultBusinessPocket, defaultPocket } =
    useIncomePockets();
  const today = useMemo(() => todayYmd(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [productAmountText, setProductAmountText] = useState('');
  const [includeDelivery, setIncludeDelivery] = useState(false);
  const [deliveryAmountText, setDeliveryAmountText] = useState('');
  const [discountText, setDiscountText] = useState('');
  const [paidOn, setPaidOn] = useState(today);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transfer');
  const [incomePocketId, setIncomePocketId] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [compressedReceipt, setCompressedReceipt] =
    useState<CompressedImage | null>(null);
  const [attachingReceipt, setAttachingReceipt] = useState(false);
  const [liveCameraOpen, setLiveCameraOpen] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const orderDeliveryFeeMinor = order?.deliveryFeeMinor ?? 0;
  const orderDeliveryMethod = order?.deliveryMethod;
  const remainingDeliveryFeeMinor = Math.max(
    0,
    orderDeliveryFeeMinor - paidDeliveryFeeMinor,
  );
  const remainingProductsMinor = Math.max(
    0,
    balanceDueMinor - remainingDeliveryFeeMinor,
  );

  useEffect(() => {
    if (!open) {
      setLiveCameraOpen(false);
      return;
    }

    const shouldPrecheckDelivery =
      remainingDeliveryFeeMinor > 0 ||
      (orderDeliveryMethod === 'Domicilio' && paidDeliveryFeeMinor === 0);

    const currency = order?.currency ?? 'COP';
    setProductAmountText(minorToMaskedInput(remainingProductsMinor, currency));
    setIncludeDelivery(shouldPrecheckDelivery);
    setDeliveryAmountText(
      minorToMaskedInput(remainingDeliveryFeeMinor, currency),
    );
    setDiscountText('');
    setPaidOn(today);
    setPaymentMethod('transfer');
    setIncomePocketId(defaultBusinessPocket?.id ?? defaultPocket?.id ?? '');
    setReference('');
    setNote('');
    setCompressedReceipt(null);
    setAttachingReceipt(false);
    setFieldErrors({});
    setFormError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [
    open,
    remainingProductsMinor,
    remainingDeliveryFeeMinor,
    orderDeliveryMethod,
    paidDeliveryFeeMinor,
    today,
    defaultBusinessPocket?.id,
    defaultPocket?.id,
  ]);

  if (!order) {
    return null;
  }

  const parsedProductMinor =
    parseMoneyInput(productAmountText, order.currency) ?? 0;
  const parsedDeliveryMinor = includeDelivery
    ? (parseMoneyInput(deliveryAmountText, order.currency) ?? 0)
    : 0;
  const parsedDiscountMinor =
    parseMoneyInput(discountText, order.currency) ?? 0;
  const grossPaymentMinor = parsedProductMinor + parsedDeliveryMinor;
  const totalPaymentMinor = Math.max(
    0,
    grossPaymentMinor - parsedDiscountMinor,
  );

  async function processReceiptFile(file: File) {
    setAttachingReceipt(true);
    setFormError(null);
    try {
      const compressed = await services.compressor.compress(file, {
        maxDimension: 1400,
        maxBytes: 350 * 1024,
      });
      setCompressedReceipt(compressed);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'No se pudo procesar la imagen del comprobante.',
      );
    } finally {
      setAttachingReceipt(false);
    }
  }

  async function handleAttachReceipt(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    try {
      await processReceiptFile(file);
    } finally {
      input.value = '';
    }
  }

  function handleClearReceipt() {
    setCompressedReceipt(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!order) return;

    if (parsedDiscountMinor > 0 && parsedDiscountMinor >= grossPaymentMinor) {
      setFieldErrors({
        discountMinor: 'El descuento debe ser menor al total del pago.',
      });
      setFormError('El descuento debe ser menor al total del pago.');
      return;
    }

    setBusy(true);
    setFieldErrors({});
    setFormError(null);

    try {
      const result = await registerOrderPayment(
        repos,
        order.id,
        {
          amountMinor: totalPaymentMinor,
          deliveryFeeMinor: parsedDeliveryMinor,
          discountMinor: parsedDiscountMinor,
          paidOn,
          paymentMethod,
          incomePocketId: incomePocketId || undefined,
          reference,
          note,
        },
        {
          receiptCompressed: compressedReceipt ?? undefined,
          syncAdapter: services.orderSync,
          deferSheetsSync: true,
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
    <>
      <Sheet
        open={open}
        onClose={onClose}
        size="xl"
        title="Registrar pago o anticipo"
        description={`${order.customerName} · ${order.orderNumber}`}
      >
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-xs font-medium text-[#525866]">
                Saldo pendiente:{' '}
                <strong className="font-mono-tabular text-sm text-[#D97706]">
                  {formatMoney(balanceDueMinor, order.currency)}
                </strong>
              </span>
              {order.deliveryFeeMinor > 0 ? (
                <span className="block text-[11px] text-[#868C98] font-mono-tabular">
                  Productos {formatMoney(remainingProductsMinor, order.currency)} · Domicilio{' '}
                  {formatMoney(remainingDeliveryFeeMinor, order.currency)}
                </span>
              ) : null}
            </div>

            {balanceDueMinor > 0 ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    setProductAmountText(
                      minorToMaskedInput(remainingProductsMinor, order.currency),
                    );
                    if (remainingDeliveryFeeMinor > 0) {
                      setIncludeDelivery(true);
                      setDeliveryAmountText(
                        minorToMaskedInput(
                          remainingDeliveryFeeMinor,
                          order.currency,
                        ),
                      );
                    }
                  }}
                >
                  Saldo total
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    setProductAmountText(
                      minorToMaskedInput(
                        Math.round(remainingProductsMinor / 2),
                        order.currency,
                      ),
                    );
                    setIncludeDelivery(false);
                    setDeliveryAmountText('');
                  }}
                >
                  50% anticipo
                </Button>
              </div>
            ) : null}
          </div>

          {formError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 p-2.5 text-xs text-[#DC2626]"
            >
              <AlertCircle
                className="h-4 w-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
            <div className="space-y-1">
              <MoneyInput
                id="payment-amount"
                label={
                  includeDelivery
                    ? `Abono al pedido (productos) (${order.currency})`
                    : `Monto del pago (${order.currency})`
                }
                currency={order.currency}
                variant="hero"
                value={productAmountText}
                onValueChange={setProductAmountText}
                error={fieldErrors.amountMinor}
              />
              <p className="text-right text-[11px] font-mono-tabular font-semibold text-[#111315]">
                = {formatMoney(parsedProductMinor, order.currency)}
              </p>
            </div>

            <TextField
              label="Fecha de pago"
              type="date"
              value={paidOn}
              onChange={(e) => setPaidOn(e.target.value)}
              error={fieldErrors.paidOn}
            />
          </div>

          <div className="rounded-2xl border border-[#E6E8EC] bg-[#F4F5F7] p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111315] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeDelivery}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIncludeDelivery(checked);
                    if (
                      checked &&
                      !deliveryAmountText &&
                      remainingDeliveryFeeMinor > 0
                    ) {
                      setDeliveryAmountText(
                        minorToMaskedInput(
                          remainingDeliveryFeeMinor,
                          order.currency,
                        ),
                      );
                    }
                  }}
                  className="h-4 w-4 rounded border-[#D0D4DC] accent-[#141517]"
                />
                <Truck className="h-4 w-4 text-[#111315]" aria-hidden="true" />
                <span>Este pago incluye domicilio</span>
              </label>

              {includeDelivery ? (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C4F82A] text-[#111315] text-on-lime px-3 py-1 text-xs font-semibold">
                  <span>Total recibido:</span>
                  <span className="font-bold font-mono-tabular">
                    {formatMoney(totalPaymentMinor, order.currency)}
                  </span>
                </div>
              ) : order.deliveryMethod === 'Domicilio' ? (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-white text-[#111315] border border-[#E6E8EC]">
                  Domicilio
                </span>
              ) : null}
            </div>

            {includeDelivery ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center pt-1.5 border-t border-slate-200">
                <MoneyInput
                  id="payment-delivery-fee"
                  label={`Valor del domicilio (${order.currency})`}
                  currency={order.currency}
                  value={deliveryAmountText}
                  onValueChange={setDeliveryAmountText}
                  error={fieldErrors.deliveryFeeMinor}
                />
                <p className="text-[11px] text-[#868C98] font-mono-tabular">
                  Domicilio: {formatMoney(parsedDeliveryMinor, order.currency)}
                  {remainingDeliveryFeeMinor > 0
                    ? ` · Precargado (${formatMoney(remainingDeliveryFeeMinor, order.currency)})`
                    : ''}
                </p>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-end">
            <MoneyInput
              id="payment-discount"
              label={`Descuento (opcional) (${order.currency})`}
              currency={order.currency}
              value={discountText}
              onValueChange={setDiscountText}
              error={fieldErrors.discountMinor}
            />
            {parsedDiscountMinor > 0 ? (
              <div className="flex items-center justify-between rounded-2xl bg-[#ECFDF3] border border-emerald-200 px-3 py-2 text-xs font-medium text-[#15803D]">
                <span>Total recibido</span>
                <span className="font-bold font-mono-tabular">
                  {formatMoney(totalPaymentMinor, order.currency)}
                </span>
              </div>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-[#525866]">
              Método de pago
            </span>
            <div
              role="radiogroup"
              aria-label="Método de pago del abono"
              className="flex flex-wrap gap-1.5"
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
                      'min-h-10 md:min-h-9 px-3.5 rounded-full text-xs font-medium border transition-executive cursor-pointer',
                      selected
                        ? 'bg-[#141517] text-white border-[#141517] font-semibold'
                        : 'bg-[#F4F5F7] text-[#525866] border-[#E6E8EC]',
                    ].join(' ')}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="payment-pocket"
                className="block text-xs font-medium text-[#525866] mb-1.5"
              >
                Análisis de ingresos
              </label>
              <select
                id="payment-pocket"
                value={incomePocketId}
                onChange={(e) => setIncomePocketId(e.target.value)}
                className="w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3 text-xs sm:text-sm text-[#111315] focus:bg-white focus:outline-2 focus:outline-[#141517]"
              >
                <option value="">Sin bolsa</option>
                {activePockets.map((pocket) => (
                  <option key={pocket.id} value={pocket.id}>
                    {pocket.name}
                  </option>
                ))}
              </select>
            </div>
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

          <div className="rounded-2xl border border-[#E6E8EC] bg-[#F4F5F7] p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="payment-receipt-input"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#525866]"
              >
                <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Comprobante de pago (opcional)</span>
              </label>
              {attachingReceipt ? (
                <span className="text-[11px] font-medium text-[#111315]">
                  Procesando comprobante…
                </span>
              ) : null}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <input
                id="payment-receipt-input"
                ref={fileInputRef}
                type="file"
                accept="image/*"
                aria-label="Adjuntar comprobante"
                onChange={handleAttachReceipt}
                className="flex-1 block w-full text-xs text-[#525866] file:mr-2.5 file:min-h-9 file:rounded-full file:border file:border-[#E6E8EC] file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[#111315] file:shadow-2xs file:cursor-pointer hover:file:bg-[#F4F5F7]"
              />

              <Button
                variant="secondary"
                size="md"
                onClick={() => setLiveCameraOpen(true)}
                className="shrink-0"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>Tomar foto con cámara</span>
              </Button>
            </div>

            {compressedReceipt ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#ECFDF3] border border-emerald-200 px-3 py-1.5 text-xs text-[#15803D] font-medium">
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Comprobante adjunto (
                    {Math.round(compressedReceipt.sizeBytes / 1024)} KB)
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleClearReceipt}
                  aria-label="Quitar comprobante"
                  className="inline-flex items-center gap-1 rounded-xl px-2 py-0.5 text-[#525866] hover:text-[#DC2626] hover:bg-white cursor-pointer shrink-0"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quitar</span>
                </button>
              </div>
            ) : null}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            fullWidth
            disabled={busy || attachingReceipt}
          >
            {busy ? 'Guardando...' : 'Guardar Pago'}
          </Button>
        </form>
      </Sheet>

      <LiveCameraSheet
        open={liveCameraOpen}
        onClose={() => setLiveCameraOpen(false)}
        onCaptured={(file) => {
          void processReceiptFile(file);
        }}
      />
    </>
  );
}
