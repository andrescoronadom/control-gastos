import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { syncOrdersFromSheet } from '../../application/orders/sync-orders';
import { useDatabase } from '../../app/database-context';
import type { Order } from '../../domain/models/order';
import {
  calculateOrderBalance,
  isOrderOverdueUnpaid,
} from '../../domain/services/order-balance';
import { formatMoney } from '../../domain/services/money';
import { todayYmd } from '../../domain/services/period';
import { normalizeText } from '../../domain/services/text';
import { AppShell } from '../components/layout/AppShell';
import { RegisterPaymentSheet } from '../components/orders/RegisterPaymentSheet';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatusBadge, type BadgeTone } from '../components/ui/StatusBadge';
import { useGroups } from '../hooks/useGroups';
import { useOrders } from '../hooks/useOrders';
import { useSettings } from '../hooks/useSettings';
import {
  ORDER_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  formatShortDate,
} from '../labels';
import { useFilterStore } from '../state/filter-store';

type OrderFilterTab = 'all' | 'pending' | 'unpaid' | 'delivered' | 'cancelled';

const FILTER_TABS: Array<{ id: OrderFilterTab; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'unpaid', label: 'Con saldo' },
  { id: 'delivered', label: 'Entregados' },
  { id: 'cancelled', label: 'Cancelados' },
];

const PAYMENT_TONES: Record<string, BadgeTone> = {
  paid: 'success',
  overpaid: 'info',
  partial: 'warning',
  unpaid: 'danger',
};

const ORDER_TONES: Record<string, BadgeTone> = {
  pending: 'neutral',
  in_progress: 'info',
  delivered: 'success',
  cancelled: 'danger',
};

export function OrdersPage() {
  const { repos, services } = useDatabase();
  const { settings } = useSettings();
  const { allGroups } = useGroups();
  const { orders, paymentsByOrder, directExpensesByOrder, isLoading } =
    useOrders();
  const { buildQueryString } = useFilterStore();

  const today = useMemo(() => todayYmd(), []);
  const currentMonthPrefix = today.slice(0, 7);

  const [filterTab, setFilterTab] = useState<OrderFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const syncingRef = useRef(false);
  const autoSyncedRef = useRef(false);

  const [payingOrder, setPayingOrder] = useState<{
    order: Order;
    balanceDueMinor: number;
    paidDeliveryFeeMinor: number;
  } | null>(null);

  const groupsById = useMemo(
    () => new Map(allGroups.map((g) => [g.id, g])),
    [allGroups],
  );

  const enrichedOrders = useMemo(() => {
    return orders.map((order) => {
      const payments = paymentsByOrder.get(order.id) ?? [];
      const directMinor = directExpensesByOrder.get(order.id) ?? 0;
      const balance = calculateOrderBalance(order, payments, directMinor);
      const overdue = isOrderOverdueUnpaid(order, balance, today);
      return { order, balance, overdue };
    });
  }, [orders, paymentsByOrder, directExpensesByOrder, today]);

  const kpis = useMemo(() => {
    let receivableMinor = 0;
    let pendingCount = 0;
    let collectedMonthMinor = 0;

    for (const { order, balance } of enrichedOrders) {
      if (order.status !== 'cancelled') {
        receivableMinor += balance.balanceDueMinor;
      }
      if (order.status === 'pending' || order.status === 'in_progress') {
        pendingCount += 1;
      }
    }

    for (const payments of paymentsByOrder.values()) {
      for (const p of payments) {
        if (
          p.status === 'confirmed' &&
          p.paidOn.startsWith(currentMonthPrefix)
        ) {
          collectedMonthMinor += p.amountMinor;
        }
      }
    }

    return { receivableMinor, pendingCount, collectedMonthMinor };
  }, [enrichedOrders, paymentsByOrder, currentMonthPrefix]);

  const filteredOrders = useMemo(() => {
    const q = normalizeText(searchQuery);
    return enrichedOrders.filter(({ order, balance }) => {
      if (
        filterTab === 'pending' &&
        order.status !== 'pending' &&
        order.status !== 'in_progress'
      ) {
        return false;
      }
      if (
        filterTab === 'unpaid' &&
        (order.status === 'cancelled' || balance.balanceDueMinor <= 0)
      ) {
        return false;
      }
      if (filterTab === 'delivered' && order.status !== 'delivered') {
        return false;
      }
      if (filterTab === 'cancelled' && order.status !== 'cancelled') {
        return false;
      }

      if (!q) return true;
      const customerMatch = normalizeText(order.customerName).includes(q);
      const numberMatch = normalizeText(order.orderNumber).includes(q);
      const itemsMatch = order.items.some((i) =>
        normalizeText(i.description).includes(q),
      );
      return customerMatch || numberMatch || itemsMatch;
    });
  }, [enrichedOrders, filterTab, searchQuery]);

  const query = buildQueryString();
  const hasSheetsConfig = Boolean(
    settings.sheetsWebAppUrl?.trim() && settings.sheetsApiToken?.trim(),
  );

  const handleSync = useCallback(
    async (options: { silentIfOffline?: boolean } = {}) => {
      if (syncingRef.current) return;
      if (
        options.silentIfOffline &&
        typeof navigator !== 'undefined' &&
        !navigator.onLine
      ) {
        return;
      }

      syncingRef.current = true;
      setSyncing(true);
      setFeedback(null);
      setSyncError(null);

      try {
        const res = await syncOrdersFromSheet({
          repos,
          syncAdapter: services.orderSync,
        });
        setFeedback(
          `Sincronización lista: ${res.imported} nuevos, ${res.updated} actualizados (${res.total} en Sheets).`,
        );
      } catch (error) {
        if (!options.silentIfOffline || (typeof navigator === 'undefined' || navigator.onLine)) {
          setSyncError(
            error instanceof Error
              ? error.message
              : 'No pudimos sincronizar con Google Sheets.',
          );
        }
      } finally {
        syncingRef.current = false;
        setSyncing(false);
      }
    },
    [repos, services.orderSync],
  );

  useEffect(() => {
    if (!hasSheetsConfig || autoSyncedRef.current) return;
    autoSyncedRef.current = true;
    void handleSync({ silentIfOffline: true });
  }, [hasSheetsConfig, handleSync]);

  return (
    <AppShell
      title="Pedidos"
      subtitle="Órdenes Web (Google Sheets) y pedidos manuales"
      rightSlot={
        <Button
          variant="secondary"
          size="md"
          disabled={syncing}
          onClick={() => void handleSync()}
          aria-label="Sincronizar pedidos"
        >
          <RefreshCw
            className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{syncing ? 'Sincronizando…' : 'Sincronizar'}</span>
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {hasSheetsConfig ? (
            <StatusBadge
              tone="success"
              label={
                settings.lastOrdersSyncAt
                  ? `Última sync: ${new Intl.DateTimeFormat('es-CO', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    }).format(new Date(settings.lastOrdersSyncAt))}`
                  : 'Google Sheets conectado'
              }
            />
          ) : (
            <Link to={`/gestion${query}`}>
              <StatusBadge
                tone="neutral"
                label="Configurar Google Sheets en Gestión"
              />
            </Link>
          )}

          <span className="text-xs text-[#475569] font-mono-tabular">
            {kpis.pendingCount}{' '}
            {kpis.pendingCount === 1 ? 'pendiente' : 'pendientes'}
          </span>
        </div>

        {feedback ? (
          <div
            role="status"
            className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-[#059669]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        ) : null}

        {syncError ? (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#DC2626]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{syncError}</span>
          </div>
        ) : null}

        {/* KPIs superiores */}
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <p className="text-xs text-[#64748B]">Por cobrar (Cartera)</p>
            <p className="mt-1 text-xl font-bold font-mono-tabular text-[#D97706]">
              {formatMoney(kpis.receivableMinor, settings.baseCurrency)}
            </p>
          </Card>
          <Card>
            <p className="text-xs text-[#64748B]">Cobrado este mes</p>
            <p className="mt-1 text-xl font-bold font-mono-tabular text-[#059669]">
              {formatMoney(kpis.collectedMonthMinor, settings.baseCurrency)}
            </p>
          </Card>
        </div>

        <Link to={`/pedidos/nuevo${query}`} className="block">
          <Button variant="primary" size="lg" fullWidth>
            <Plus className="h-5 w-5" aria-hidden="true" />
            <span>Nuevo pedido</span>
          </Button>
        </Link>

        {/* Buscador y filtros */}
        <div>
          <label
            htmlFor="orders-search"
            className="block text-xs font-medium text-[#475569] mb-1.5"
          >
            Buscar por cliente, código o producto
          </label>
          <div className="relative">
            <Search
              className="h-4 w-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              id="orders-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Ej: María, QG-2026, Torta..."
              className="w-full min-h-11 md:min-h-9 rounded-2xl bg-white border border-slate-300 pl-10 pr-4 text-sm text-[#0F172A] placeholder:text-[#64748B] focus:outline-2 focus:outline-[#0E6F55]"
            />
          </div>
        </div>

        <div
          role="group"
          aria-label="Filtrar pedidos"
          className="flex gap-2 overflow-x-auto pb-1"
        >
          {FILTER_TABS.map((tab) => {
            const selected = filterTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={[
                  'min-h-11 md:min-h-9 px-3.5 rounded-full text-xs sm:text-sm font-medium shrink-0 transition-executive cursor-pointer',
                  selected
                    ? 'bg-[#0E6F55] text-white font-semibold shadow-xs'
                    : 'bg-white text-[#475569] border border-slate-200 hover:text-[#0F172A]',
                ].join(' ')}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Lista */}
        {isLoading ? (
          <Card className="py-8 text-center text-sm text-[#64748B]">
            Cargando pedidos…
          </Card>
        ) : filteredOrders.length === 0 ? (
          <Card className="py-8 text-center space-y-2">
            <p className="text-sm font-semibold text-[#0F172A]">
              {orders.length === 0
                ? 'Sin pedidos importados o registrados'
                : 'No hay pedidos que coincidan con este filtro'}
            </p>
            <p className="text-xs text-[#64748B] max-w-sm mx-auto">
              {orders.length === 0
                ? 'Crea un pedido manual o sincroniza tus pedidos web desde Google Sheets.'
                : 'Prueba cambiando la pestaña o limpiando el buscador.'}
            </p>
          </Card>
        ) : (
          <div className="space-y-3">
            {filteredOrders.map(({ order, balance, overdue }) => {
              const group = groupsById.get(order.groupId);
              const pctPaid =
                order.totalAmountMinor > 0
                  ? Math.min(
                      100,
                      Math.round(
                        (balance.paidConfirmedMinor / order.totalAmountMinor) *
                          100,
                      ),
                    )
                  : 0;
              const summaryItems =
                order.items.length > 0
                  ? order.items
                      .map((i) => `${i.quantity}× ${i.description}`)
                      .join(', ')
                  : 'Pedido personalizado';

              return (
                <Card key={order.id} className="space-y-3">
                  <Link
                    to={`/pedidos/${order.id}${query}`}
                    className="block space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm font-bold text-[#0F172A] truncate">
                            {order.customerName}
                          </h3>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                            {order.origin === 'web_sheet' ? 'Web' : 'Manual'}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] font-mono-tabular mt-0.5">
                          {order.orderNumber} · {group?.name ?? 'Negocio'}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <StatusBadge
                          tone={ORDER_TONES[order.status]}
                          label={ORDER_STATUS_LABELS[order.status]}
                        />
                        {overdue ? (
                          <StatusBadge tone="danger" label="Vencido" />
                        ) : (
                          <StatusBadge
                            tone={PAYMENT_TONES[balance.paymentStatus]}
                            label={PAYMENT_STATUS_LABELS[balance.paymentStatus]}
                          />
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-[#475569] line-clamp-1">
                      {summaryItems}
                    </p>

                    {order.deliveryOn ? (
                      <p className="text-xs text-[#64748B]">
                        Entrega: {formatShortDate(order.deliveryOn)}
                        {order.deliverySlot ? ` · ${order.deliverySlot}` : ''}
                        {order.deliveryMethod
                          ? ` · ${order.deliveryMethod}`
                          : ''}
                      </p>
                    ) : null}

                    {/* Barra de progreso Cobrado / Total */}
                    <div className="space-y-1 pt-1">
                      <div className="flex items-center justify-between text-xs font-mono-tabular">
                        <span className="text-[#475569]">
                          Cobrado:{' '}
                          <strong className="text-[#059669]">
                            {formatMoney(
                              balance.paidConfirmedMinor,
                              order.currency,
                            )}
                          </strong>{' '}
                          / {formatMoney(order.totalAmountMinor, order.currency)}
                        </span>
                        {balance.balanceDueMinor > 0 ? (
                          <span className="font-bold text-[#D97706]">
                            Saldo:{' '}
                            {formatMoney(balance.balanceDueMinor, order.currency)}
                          </span>
                        ) : null}
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#0E6F55] transition-executive"
                          style={{ width: `${pctPaid}%` }}
                        />
                      </div>
                    </div>
                  </Link>

                  {order.status !== 'cancelled' &&
                  balance.balanceDueMinor > 0 ? (
                    <div className="pt-1 border-t border-slate-100">
                      <Button
                        variant="primary"
                        size="md"
                        fullWidth
                        onClick={() =>
                          setPayingOrder({
                            order,
                            balanceDueMinor: balance.balanceDueMinor,
                            paidDeliveryFeeMinor: balance.paidDeliveryFeeMinor,
                          })
                        }
                      >
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                        <span>Registrar Pago</span>
                      </Button>
                    </div>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      <RegisterPaymentSheet
        open={payingOrder !== null}
        order={payingOrder?.order ?? null}
        balanceDueMinor={payingOrder?.balanceDueMinor ?? 0}
        paidDeliveryFeeMinor={payingOrder?.paidDeliveryFeeMinor ?? 0}
        onClose={() => setPayingOrder(null)}
        onSaved={(msg) => {
          setSyncError(null);
          setFeedback(msg);
        }}
      />
    </AppShell>
  );
}
