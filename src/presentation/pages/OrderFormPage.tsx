import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { DomainValidationError } from '../../application/errors';
import { createOrder, updateOrder } from '../../application/orders/order-service';
import { useDatabase } from '../../app/database-context';
import type { OrderItem } from '../../domain/models/order';
import {
  formatMoney,
  minorToMaskedInput,
  parseMoneyInput,
} from '../../domain/services/money';
import { todayYmd } from '../../domain/services/period';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { MoneyInput } from '../components/ui/MoneyInput';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { TextField } from '../components/ui/TextField';
import { useOrderDetail } from '../hooks/useOrders';
import { useSettings } from '../hooks/useSettings';
import { useFilterStore } from '../state/filter-store';

interface ItemDraftRow {
  description: string;
  quantityText: string;
  unitPriceText: string;
}

export function OrderFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const { repos } = useDatabase();
  const { settings } = useSettings();
  const { order: editingOrder, isLoading } = useOrderDetail(id);
  const { buildQueryString } = useFilterStore();

  const today = useMemo(() => todayYmd(), []);
  const hydratedRef = useRef(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderedOn, setOrderedOn] = useState(today);
  const [deliveryOn, setDeliveryOn] = useState('');
  const [deliverySlot, setDeliverySlot] = useState<'Mañana' | 'Tarde'>('Mañana');
  const [deliveryMethod, setDeliveryMethod] = useState<
    'Recoger en tienda' | 'Domicilio'
  >('Recoger en tienda');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [items, setItems] = useState<ItemDraftRow[]>([
    { description: '', quantityText: '1', unitPriceText: '' },
  ]);
  const [deliveryFeeText, setDeliveryFeeText] = useState('');
  const [discountText, setDiscountText] = useState('');
  const [notes, setNotes] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isEditing || !editingOrder || hydratedRef.current) return;
    hydratedRef.current = true;
    setCustomerName(editingOrder.customerName);
    setCustomerPhone(editingOrder.customerPhone ?? '');
    setOrderedOn(editingOrder.orderedOn);
    setDeliveryOn(editingOrder.deliveryOn ?? '');
    setDeliverySlot(editingOrder.deliverySlot ?? 'Mañana');
    setDeliveryMethod(
      editingOrder.deliveryMethod === 'Domicilio'
        ? 'Domicilio'
        : 'Recoger en tienda',
    );
    setDeliveryAddress(editingOrder.deliveryAddress ?? '');
    setItems(
      editingOrder.items.length > 0
        ? editingOrder.items.map((item) => ({
            description: item.description,
            quantityText: String(item.quantity),
            unitPriceText: minorToMaskedInput(
              item.unitPriceMinor,
              editingOrder.currency,
            ),
          }))
        : [{ description: '', quantityText: '1', unitPriceText: '' }],
    );
    setDeliveryFeeText(
      minorToMaskedInput(editingOrder.deliveryFeeMinor, editingOrder.currency),
    );
    setDiscountText(
      minorToMaskedInput(editingOrder.discountMinor, editingOrder.currency),
    );
    setNotes(editingOrder.notes ?? '');
  }, [isEditing, editingOrder]);

  const parsedItems: OrderItem[] = useMemo(() => {
    return items
      .map((row) => {
        const desc = row.description.trim();
        const qty = Math.max(1, Number.parseInt(row.quantityText || '1', 10) || 1);
        const unit =
          parseMoneyInput(row.unitPriceText, settings.baseCurrency) ?? 0;
        if (!desc && unit === 0) return null;
        return {
          description: desc || 'Producto',
          quantity: qty,
          unitPriceMinor: unit,
          totalPriceMinor: qty * unit,
        };
      })
      .filter((x): x is OrderItem => x !== null);
  }, [items, settings.baseCurrency]);

  const subtotalMinor = useMemo(
    () => parsedItems.reduce((sum, item) => sum + item.totalPriceMinor, 0),
    [parsedItems],
  );
  const deliveryFeeMinor =
    parseMoneyInput(deliveryFeeText, settings.baseCurrency) ?? 0;
  const discountMinor =
    parseMoneyInput(discountText, settings.baseCurrency) ?? 0;
  const totalMinor = Math.max(
    0,
    subtotalMinor + deliveryFeeMinor - discountMinor,
  );

  function updateItemRow(index: number, patch: Partial<ItemDraftRow>) {
    setItems((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)),
    );
  }

  function addItemRow() {
    setItems((prev) => [
      ...prev,
      { description: '', quantityText: '1', unitPriceText: '' },
    ]);
  }

  function removeItemRow(index: number) {
    setItems((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== index),
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFieldErrors({});
    setFormError(null);

    const payload = {
      customerName,
      customerPhone,
      orderedOn,
      deliveryOn: deliveryOn || undefined,
      deliverySlot,
      deliveryMethod,
      deliveryAddress:
        deliveryMethod === 'Domicilio' ? deliveryAddress : undefined,
      notes,
      deliveryFeeMinor,
      discountMinor,
      items: parsedItems,
    };

    try {
      const query = buildQueryString();
      if (isEditing && id) {
        await updateOrder(repos, id, payload);
        navigate(`/pedidos/${id}${query}`);
      } else {
        const created = await createOrder(repos, payload);
        navigate(`/pedidos/${created.id}${query}`);
      }
    } catch (error) {
      if (error instanceof DomainValidationError) {
        setFieldErrors(error.fieldErrors ?? {});
        setFormError(error.message);
      } else {
        setFormError('No se pudo guardar el pedido.');
      }
    } finally {
      setBusy(false);
    }
  }

  if (isEditing && isLoading) {
    return (
      <AppShell
        title="Editar pedido"
        backTo={id ? `/pedidos/${id}` : '/pedidos'}
        backLabel="Volver"
      >
        <Card className="py-8 text-center text-sm text-[#868C98]">
          Cargando pedido…
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={isEditing ? 'Editar pedido' : 'Nuevo pedido'}
      subtitle="Registro de pedidos de clientes"
      backTo={isEditing && id ? `/pedidos/${id}` : '/pedidos'}
      backLabel={isEditing ? 'Volver' : 'Pedidos'}
    >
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

        <Card className="space-y-3">
          <TextField
            label="Nombre del cliente"
            placeholder="Ej: Laura Gómez"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            error={fieldErrors.customerName}
            required
          />
          <TextField
            label="WhatsApp / Teléfono (opcional)"
            type="tel"
            placeholder="Ej: 3001234567"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
          />
        </Card>

        <Card className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TextField
              label="Fecha del pedido"
              type="date"
              value={orderedOn}
              onChange={(e) => setOrderedOn(e.target.value)}
              error={fieldErrors.orderedOn}
            />
            <TextField
              label="Fecha de entrega (opcional)"
              type="date"
              value={deliveryOn}
              onChange={(e) => setDeliveryOn(e.target.value)}
              error={fieldErrors.deliveryOn}
            />
          </div>

          <SegmentedControl
            label="Franja"
            value={deliverySlot}
            options={[
              { value: 'Mañana', label: 'Mañana' },
              { value: 'Tarde', label: 'Tarde' },
            ]}
            onChange={setDeliverySlot}
          />

          <SegmentedControl
            label="Método de entrega"
            value={deliveryMethod}
            options={[
              { value: 'Recoger en tienda', label: 'Recoger en tienda' },
              { value: 'Domicilio', label: 'Domicilio' },
            ]}
            onChange={setDeliveryMethod}
          />

          {deliveryMethod === 'Domicilio' ? (
            <TextField
              label="Dirección de entrega"
              placeholder="Ej: Cra 43A # 30-15, Apto 402"
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
            />
          ) : null}
        </Card>

        {/* Productos / Ítems */}
        <Card className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#111315]">
              Productos del pedido
            </h3>
            <Button variant="secondary" size="sm" onClick={addItemRow}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Agregar producto</span>
            </Button>
          </div>

          <div className="space-y-3">
            {items.map((row, index) => (
              <div
                key={index}
                className="rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#868C98]">
                    Producto #{index + 1}
                  </span>
                  {items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeItemRow(index)}
                      aria-label={`Quitar producto ${index + 1}`}
                      className="text-xs text-[#DC2626] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Quitar</span>
                    </button>
                  ) : null}
                </div>

                <TextField
                  label="Descripción"
                  placeholder="Ej: Producto o servicio personalizado"
                  value={row.description}
                  onChange={(e) =>
                    updateItemRow(index, { description: e.target.value })
                  }
                />

                <div className="grid grid-cols-2 gap-2">
                  <TextField
                    label="Cantidad"
                    type="number"
                    min={1}
                    value={row.quantityText}
                    onChange={(e) =>
                      updateItemRow(index, { quantityText: e.target.value })
                    }
                  />
                  <MoneyInput
                    label={`Precio unitario (${settings.baseCurrency})`}
                    currency={settings.baseCurrency}
                    value={row.unitPriceText}
                    onValueChange={(masked) =>
                      updateItemRow(index, { unitPriceText: masked })
                    }
                  />
                </div>
              </div>
            ))}
          </div>

          {fieldErrors.items ? (
            <p role="alert" className="text-xs text-[#DC2626] font-medium">
              {fieldErrors.items}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3 pt-2">
            <MoneyInput
              label={`Domicilio (${settings.baseCurrency})`}
              currency={settings.baseCurrency}
              helpText="Se precargará automáticamente al registrar el pago."
              value={deliveryFeeText}
              onValueChange={setDeliveryFeeText}
            />
            <MoneyInput
              label={`Descuento (${settings.baseCurrency})`}
              currency={settings.baseCurrency}
              value={discountText}
              onValueChange={setDiscountText}
            />
          </div>

          <div className="rounded-2xl bg-[#141517] border border-[#141517] px-4 py-3.5 flex items-center justify-between">
            <span className="text-xs font-semibold text-white/75">
              Total del pedido
            </span>
            <span className="text-xl font-bold font-mono-tabular text-[#C4F82A]">
              {formatMoney(totalMinor, settings.baseCurrency)}
            </span>
          </div>
        </Card>

        <Card>
          <TextField
            label="Notas / observaciones (opcional)"
            placeholder="Ej: Mensaje en tarjeta, alergias o detalles de entrega"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Card>

        <div className="fixed bottom-16 md:bottom-0 inset-x-0 md:pl-64 z-20 border-t border-[#E6E8EC] bg-white/95 backdrop-blur px-4 py-3">
          <div className="mx-auto max-w-4xl">
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={busy}
            >
              {busy
                ? 'Guardando...'
                : isEditing
                  ? 'Guardar cambios'
                  : 'Guardar Pedido'}
            </Button>
          </div>
        </div>
      </form>
    </AppShell>
  );
}
