import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Maximize2,
  Pencil,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import {
  refundOrderPayment,
  updateOrderStatus,
} from '../../application/orders/order-service';
import { useDatabase } from '../../app/database-context';
import type { OrderStatus } from '../../domain/models/common';
import { formatMoney, formatSignedMoney } from '../../domain/services/money';
import { nextOrderStatus } from '../../domain/services/order-balance';
import { AppShell } from '../components/layout/AppShell';
import { RegisterPaymentSheet } from '../components/orders/RegisterPaymentSheet';
import { Button } from '../components/ui/Button';
import { Card, PaperCard } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Sheet } from '../components/ui/Sheet';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useGroups } from '../hooks/useGroups';
import { useOrderDetail } from '../hooks/useOrders';
import { useReceipt } from '../hooks/useReceipt';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  formatShortDate,
} from '../labels';
import { useFilterStore } from '../state/filter-store';

const STEPPER_STATES: Array<{ status: OrderStatus; label: string }> = [
  { status: 'pending', label: '1. Pendiente' },
  { status: 'in_progress', label: '2. En preparación' },
  { status: 'delivered', label: '3. Entregado' },
];

export function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { repos, services } = useDatabase();
  const { allGroups } = useGroups();
  const { buildQueryString } = useFilterStore();
  const {
    isLoading,
    order,
    payments,
    directExpenses,
    profitability,
  } = useOrderDetail(id);

  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);
  const [inspectReceiptId, setInspectReceiptId] = useState<string | undefined>(
    undefined,
  );
  const { imageUrl: paymentReceiptUrl } = useReceipt(inspectReceiptId);

  const [confirmCancel, setConfirmCancel] = useState(false);
  const [refundOnCancel, setRefundOnCancel] = useState(true);
  const [refundTargetId, setRefundTargetId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const query = buildQueryString();

  if (isLoading) {
    return (
      <AppShell title="Detalle de pedido" backTo="/pedidos" backLabel="Pedidos">
        <Card className="py-8 text-center text-sm text-[#64748B]">
          Cargando pedido…
        </Card>
      </AppShell>
    );
  }

  if (!order || !profitability) {
    return (
      <AppShell title="Detalle de pedido" backTo="/pedidos" backLabel="Pedidos">
        <Card className="py-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#0F172A]">
            No encontramos este pedido
          </p>
          <Link to={`/pedidos${query}`}>
            <Button variant="secondary" size="md">
              Volver a Pedidos
            </Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  const group = allGroups.find((g) => g.id === order.groupId);
  const nextStatus = nextOrderStatus(order.status);
  const activeStepIdx = STEPPER_STATES.findIndex(
    (s) => s.status === order.status,
  );

  async function handleAdvanceStatus(target: OrderStatus) {
    if (!order) return;
    setBusy(true);
    setFeedback(null);
    setActionError(null);
    try {
      const res = await updateOrderStatus(repos, order.id, target, {
        syncAdapter: services.orderSync,
      });
      setFeedback(
        res.syncWarning
          ? `Estado actualizado (${res.syncWarning})`
          : `Estado actualizado a ${ORDER_STATUS_LABELS[target]}`,
      );
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'No se pudo actualizar el estado.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmCancel() {
    if (!order) return;
    setBusy(true);
    setFeedback(null);
    setActionError(null);
    try {
      const res = await updateOrderStatus(repos, order.id, 'cancelled', {
        refundConfirmedPayments:
          profitability && profitability.paidConfirmedMinor > 0
            ? refundOnCancel
            : false,
        syncAdapter: services.orderSync,
      });
      setConfirmCancel(false);
      setFeedback(
        res.syncWarning
          ? `Pedido cancelado (${res.syncWarning})`
          : 'Pedido cancelado correctamente',
      );
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : 'No se pudo cancelar.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRefundPayment() {
    if (!refundTargetId) return;
    setBusy(true);
    try {
      await refundOrderPayment(repos, refundTargetId);
      setFeedback('Pago marcado como reembolsado');
      setRefundTargetId(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      title={`Pedido ${order.orderNumber}`}
      subtitle={`${order.customerName} · ${group?.name ?? 'Negocio'}`}
      backTo="/pedidos"
      backLabel="Pedidos"
    >
      <div className="space-y-4 pb-8">
        {feedback ? (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-[#059669]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        ) : null}

        {actionError ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        ) : null}

        {/* Stepper de estado (P4) */}
        {order.status === 'cancelled' ? (
          <Card className="border-red-200 bg-red-50 flex items-center justify-between gap-2">
            <StatusBadge tone="danger" label="Pedido Cancelado" />
            <span className="text-xs text-[#DC2626]">
              Excluido de ventas y cartera por cobrar
            </span>
          </Card>
        ) : (
          <Card className="space-y-3">
            <ol className="grid grid-cols-3 gap-2" aria-label="Estado del pedido">
              {STEPPER_STATES.map((item, idx) => {
                const current = item.status === order.status;
                const done = activeStepIdx > idx;
                return (
                  <li
                    key={item.status}
                    className={[
                      'rounded-2xl px-2 py-2 text-center text-xs font-medium border transition-executive',
                      current
                        ? 'bg-[#0E6F55] border-[#0E6F55] text-white font-semibold'
                        : done
                          ? 'bg-emerald-50 border-emerald-200 text-[#0E6F55]'
                          : 'bg-[#F8FAFC] border-slate-200 text-[#64748B]',
                    ].join(' ')}
                  >
                    {item.label}
                  </li>
                );
              })}
            </ol>

            {nextStatus ? (
              <Button
                variant="secondary"
                size="md"
                fullWidth
                disabled={busy}
                onClick={() => void handleAdvanceStatus(nextStatus)}
              >
                <span>Avanzar a {ORDER_STATUS_LABELS[nextStatus]}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : null}
          </Card>
        )}

        {/* Tarjeta Resumen Nivel 3 (PaperCard) */}
        <PaperCard className="space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Orden de pedido ·{' '}
                {order.origin === 'web_sheet' ? 'Sitio Web' : 'Manual'}
              </p>
              <h3 className="mt-1 text-xl font-bold text-[#0F172A]">
                {order.customerName}
              </h3>
              {order.customerPhone ? (
                <p className="text-xs text-slate-600 font-mono-tabular">
                  {order.customerPhone}
                </p>
              ) : null}
            </div>
            <StatusBadge
              tone={
                profitability.paymentStatus === 'paid'
                  ? 'success'
                  : profitability.paymentStatus === 'partial'
                    ? 'warning'
                    : 'danger'
              }
              label={PAYMENT_STATUS_LABELS[profitability.paymentStatus]}
            />
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-slate-500">Fecha pedido</dt>
              <dd className="font-semibold font-mono-tabular">
                {formatShortDate(order.orderedOn)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Entrega</dt>
              <dd className="font-semibold">
                {order.deliveryOn
                  ? `${formatShortDate(order.deliveryOn)}${order.deliverySlot ? ` · ${order.deliverySlot}` : ''}`
                  : 'Por definir'}
              </dd>
            </div>
            {order.deliveryMethod ? (
              <div className="col-span-2">
                <dt className="text-slate-500">Modalidad</dt>
                <dd className="font-medium">
                  {order.deliveryMethod}
                  {order.deliveryAddress ? ` — ${order.deliveryAddress}` : ''}
                </dd>
              </div>
            ) : null}
          </dl>

          {/* Ítems */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Detalle ({order.items.length})
            </p>
            <ul className="divide-y divide-slate-200 text-xs">
              {order.items.map((item, idx) => (
                <li
                  key={`${item.description}-${idx}`}
                  className="py-1.5 flex items-center justify-between gap-2"
                >
                  <span className="text-[#0F172A]">
                    {item.quantity}× {item.description}
                  </span>
                  <span className="font-mono-tabular font-semibold">
                    {formatMoney(item.totalPriceMinor, order.currency)}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* Totales y Margen directo */}
          <div className="pt-3 border-t border-slate-200 space-y-1.5 text-sm">
            {order.deliveryFeeMinor > 0 || order.discountMinor > 0 ? (
              <>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500">Subtotal productos</span>
                  <span className="font-semibold font-mono-tabular text-slate-700">
                    {formatMoney(order.subtotalMinor, order.currency)}
                  </span>
                </div>
                {order.deliveryFeeMinor > 0 ? (
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Domicilio</span>
                    <span className="font-semibold font-mono-tabular text-slate-700">
                      {formatMoney(order.deliveryFeeMinor, order.currency)}
                    </span>
                  </div>
                ) : null}
                {order.discountMinor > 0 ? (
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Descuento</span>
                    <span className="font-semibold font-mono-tabular text-[#059669]">
                      -{formatMoney(order.discountMinor, order.currency)}
                    </span>
                  </div>
                ) : null}
              </>
            ) : null}
            <div className="flex justify-between">
              <span className="text-slate-600">Total pedido</span>
              <span className="font-bold font-mono-tabular">
                {formatMoney(order.totalAmountMinor, order.currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Total cobrado</span>
              <span className="font-bold font-mono-tabular text-[#059669]">
                {formatMoney(profitability.paidConfirmedMinor, order.currency)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Saldo pendiente</span>
              <span className="font-bold font-mono-tabular text-[#D97706]">
                {formatMoney(profitability.balanceDueMinor, order.currency)}
              </span>
            </div>
            {profitability.directExpensesMinor > 0 ? (
              <>
                <div className="flex justify-between pt-1 border-t border-slate-200">
                  <span className="text-slate-600">Gastos directos</span>
                  <span className="font-semibold font-mono-tabular text-[#DC2626]">
                    -
                    {formatMoney(
                      profitability.directExpensesMinor,
                      order.currency,
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-semibold text-[#0F172A]">
                    Margen directo (cobrado)
                  </span>
                  <span
                    className={[
                      'font-bold font-mono-tabular',
                      profitability.directMarginMinor >= 0
                        ? 'text-[#059669]'
                        : 'text-[#DC2626]',
                    ].join(' ')}
                  >
                    {formatSignedMoney(
                      profitability.directMarginMinor,
                      order.currency,
                    )}
                  </span>
                </div>
              </>
            ) : null}
          </div>

          {order.notes ? (
            <div className="pt-3 border-t border-slate-200 text-xs">
              <p className="text-slate-500">Notas</p>
              <p className="mt-0.5 text-[#0F172A]">{order.notes}</p>
            </div>
          ) : null}
        </PaperCard>

        {/* Botones principales */}
        {order.status !== 'cancelled' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={() => setPaymentSheetOpen(true)}
            >
              <CreditCard className="h-5 w-5" aria-hidden="true" />
              <span>Registrar Pago</span>
            </Button>
            <Link to={`/pedidos/${order.id}/editar${query}`} className="block">
              <Button variant="secondary" size="lg" fullWidth>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>Editar pedido</span>
              </Button>
            </Link>
          </div>
        ) : null}

        {/* Historial de Abonos */}
        <Card className="space-y-3">
          <h3 className="text-sm font-semibold text-[#0F172A]">
            Abonos y pagos ({payments.length})
          </h3>
          {payments.length === 0 ? (
            <p className="text-xs text-[#64748B]">
              Aún no hay abonos registrados para este pedido.
            </p>
          ) : (
            <div className="space-y-2">
              {payments.map((payment) => (
                <div
                  key={payment.id}
                  className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={[
                          'text-sm font-bold font-mono-tabular',
                          payment.status === 'refunded'
                            ? 'line-through text-[#64748B]'
                            : 'text-[#059669]',
                        ].join(' ')}
                      >
                        {formatMoney(payment.amountMinor, payment.currency)}
                      </span>
                      {payment.status === 'refunded' ? (
                        <StatusBadge tone="danger" label="Reembolsado" />
                      ) : null}
                    </div>
                    <p className="text-xs text-[#64748B]">
                      {formatShortDate(payment.paidOn)} ·{' '}
                      {PAYMENT_METHOD_LABELS[payment.paymentMethod]}
                      {payment.reference ? ` · ${payment.reference}` : ''}
                    </p>
                    {payment.deliveryFeeMinor && payment.deliveryFeeMinor > 0 ? (
                      <p className="text-[11px] font-mono-tabular text-[#0E6F55]">
                        Pedido{' '}
                        {formatMoney(
                          Math.max(
                            0,
                            payment.amountMinor - payment.deliveryFeeMinor,
                          ),
                          payment.currency,
                        )}{' '}
                        + Domicilio{' '}
                        {formatMoney(payment.deliveryFeeMinor, payment.currency)}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {payment.receiptId ? (
                      <Button
                        variant="secondary"
                        size="md"
                        aria-label="Ver comprobante de pago"
                        onClick={() => setInspectReceiptId(payment.receiptId)}
                      >
                        <Maximize2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    ) : null}
                    {payment.status === 'confirmed' ? (
                      <Button
                        variant="ghost"
                        size="md"
                        aria-label="Reembolsar pago"
                        onClick={() => setRefundTargetId(payment.id)}
                      >
                        <RotateCcw
                          className="h-4 w-4 text-[#D97706]"
                          aria-hidden="true"
                        />
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Gastos Directos Vinculados */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Gastos directos vinculados ({directExpenses.length})
            </h3>
            <Link to={`/gastos/nuevo?orderId=${order.id}`}>
              <Button variant="secondary" size="md">
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Registrar gasto</span>
              </Button>
            </Link>
          </div>
          {directExpenses.length === 0 ? (
            <p className="text-xs text-[#64748B]">
              Opcional: vincula empaques especiales, toppers o envíos propios de
              este pedido para ver su margen directo.
            </p>
          ) : (
            <div className="space-y-2">
              {directExpenses.map((exp) => (
                <Link
                  key={exp.id}
                  to={`/gastos/${exp.id}${query}`}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3 hover:bg-slate-100"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#0F172A] truncate">
                      {exp.merchant}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {formatShortDate(exp.occurredOn)}
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono-tabular text-[#DC2626] shrink-0">
                    -{formatMoney(exp.totalAmountMinor, exp.currency)}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>

        {/* Zona de riesgo (P2) */}
        {order.status !== 'cancelled' ? (
          <Card className="border-red-200 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
              Zona de riesgo
            </p>
            <Button
              variant="danger"
              size="md"
              fullWidth
              onClick={() => setConfirmCancel(true)}
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              <span>Cancelar pedido</span>
            </Button>
          </Card>
        ) : null}
      </div>

      <RegisterPaymentSheet
        open={paymentSheetOpen}
        order={order}
        balanceDueMinor={profitability.balanceDueMinor}
        paidDeliveryFeeMinor={profitability.paidDeliveryFeeMinor}
        onClose={() => setPaymentSheetOpen(false)}
        onSaved={(msg) => {
          setActionError(null);
          setFeedback(msg);
        }}
      />

      {/* Modal Cancelar Pedido */}
      {confirmCancel ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirmar cancelación de pedido"
            className="w-full max-w-md rounded-3xl bg-white border border-red-200 p-5 shadow-2xl space-y-4"
          >
            <h3 className="text-base font-semibold text-[#0F172A]">
              ¿Cancelar pedido {order.orderNumber}?
            </h3>
            <p className="text-sm text-[#475569]">
              El pedido dejará de contar en Ventas Totales y Cartera por Cobrar.
              {order.externalId
                ? ' Si la sincronización saliente está activa, se escribirá "Cancelado" en Google Sheets para liberar el cupo.'
                : ''}
            </p>

            {profitability.paidConfirmedMinor > 0 ? (
              <label className="flex items-start gap-2.5 rounded-2xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={refundOnCancel}
                  onChange={(e) => setRefundOnCancel(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Este pedido tiene{' '}
                  <strong>
                    {formatMoney(
                      profitability.paidConfirmedMinor,
                      order.currency,
                    )}
                  </strong>{' '}
                  en abonos confirmados. Marcar esos abonos como{' '}
                  <strong>Reembolsado</strong>.
                </span>
              </label>
            ) : null}

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <Button
                variant="secondary"
                size="md"
                disabled={busy}
                onClick={() => setConfirmCancel(false)}
              >
                Volver
              </Button>
              <Button
                variant="danger"
                size="md"
                disabled={busy}
                onClick={() => void handleConfirmCancel()}
              >
                Confirmar cancelación
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={refundTargetId !== null}
        title="¿Marcar pago como reembolsado?"
        description="El abono dejará de sumar al total cobrado del pedido, se eliminará el ingreso vinculado y se actualizará el saldo pendiente."
        confirmLabel="Marcar reembolsado"
        busy={busy}
        onCancel={() => setRefundTargetId(null)}
        onConfirm={() => void handleRefundPayment()}
      />

      <Sheet
        open={Boolean(inspectReceiptId)}
        onClose={() => setInspectReceiptId(undefined)}
        title="Comprobante de pago"
      >
        {paymentReceiptUrl ? (
          <img
            src={paymentReceiptUrl}
            alt="Comprobante del pago"
            className="w-full max-h-[70dvh] object-contain rounded-2xl bg-[#F8FAFC]"
          />
        ) : (
          <p className="text-sm text-[#64748B]">Cargando comprobante…</p>
        )}
      </Sheet>
    </AppShell>
  );
}
