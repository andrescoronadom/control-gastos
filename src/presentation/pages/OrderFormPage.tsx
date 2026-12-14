import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { DomainValidationError } from '../../application/errors';
import { createOrder, updateOrder } from '../../application/orders/order-service';
import { useDatabase } from '../../app/database-context';
import type { OrderItem } from '../../domain/models/order';
import { formatMoney, parseMoneyInput } from '../../domain/services/money';
import { todayYmd } from '../../domain/services/period';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { TextField } from '../components/ui/TextField';
import { useGroups } from '../hooks/useGroups';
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
  const { activeGroups } = useGroups();
  const { order: editingOrder, isLoading } = useOrderDetail(id);
  const { buildQueryString } = useFilterStore();

  const today = useMemo(() => todayYmd(), []);
  const hydratedRef = useRef(false);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [groupId, setGroupId] = useState('');
  const [orderedOn, setOrderedOn] = useState(today);
  const [deliveryOn, setDeliveryOn] = useState('');
  const [deliverySlot, setDeliverySlot] = useState<'Mañana' | 'Tarde'>('Mañana');
  const [deliveryMethod, setDeliveryMethod] = useState<
    'Recoger en Envigado' | 'Domicilio'
  >('Recoger en Envigado');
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
    if (isEditing || groupId || activeGroups.length === 0) return;
    const business = activeGroups.find((g) => g.groupKind === 'business');
    setGroupId(business?.id ?? activeGroups[0].id);
  }, [isEditing, groupId, activeGroups]);

  useEffect(() => {
    if (!isEditing || !editingOrder || hydratedRef.current) return;
    hydratedRef.current = true;
    setCustomerName(editingOrder.customerName);
    setCustomerPhone(editingOrder.customerPhone ?? '');
    setGroupId(editingOrder.groupId);
    setOrderedOn(editingOrder.orderedOn);
    setDeliveryOn(editingOrder.deliveryOn ?? '');
    setDeliverySlot(editingOrder.deliverySlot ?? 'Mañana');
    setDeliveryMethod(editingOrder.deliveryMethod ?? 'Recoger en Envigado');
    setDeliveryAddress(editingOrder.deliveryAddress ?? '');
    setItems(
      editingOrder.items.length > 0
        ? editingOrder.items.map((item) => ({
            description: item.description,
            quantityText: String(item.quantity),
            unitPriceText: String(item.unitPriceMinor),
          }))
        : [{ description: '', quantityText: '1', unitPriceText: '' }],
    );
    setDeliveryFeeText(
      editingOrder.deliveryFeeMinor > 0
        ? String(editingOrder.deliveryFeeMinor)
        : '',
    );
    setDiscountText(
      editingOrder.discountMinor > 0 ? String(editingOrder.discountMinor) : '',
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
      groupId,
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
        <Card className="py-8 text-center text-sm text-[#64748B]">
          Cargando pedido…
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={isEditing ? 'Editar pedido' : 'Nuevo pedido'}
      subtitle="Registro de órdenes del emprendimiento o campañas"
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

          <div className="space-y-1.5">
            <label
              htmlFor="order-group"
              className="block text-xs font-medium text-[#475569]"
            >
              Grupo del negocio / campaña
            </label>
            <select
              id="order-group"
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F8FAFC] border border-slate-300 px-3.5 text-sm text-[#0F172A] focus:outline-2 focus:outline-[#0E6F55]"
            >
              {activeGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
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
              { value: 'Recoger en Envigado', label: 'Recoger en Envigado' },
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
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Productos del pedido
            </h3>
            <Button variant="secondary" size="md" onClick={addItemRow}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Agregar producto</span>
            </Button>
          </div>

          <div className="space-y-3">
            {items.map((row, index) => (
              <div
                key={index}
                className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#64748B]">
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
                  placeholder="Ej: Torta chocolate 10 porciones"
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
                  <TextField
                    label={`Precio unitario (${settings.baseCurrency})`}
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={row.unitPriceText}
                    onChange={(e) =>
                      updateItemRow(index, { unitPriceText: e.target.value })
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
            <TextField
              label={`Domicilio (${settings.baseCurrency})`}
              type="text"
              inputMode="numeric"
              placeholder="0"
              helpText="Se precargará automáticamente al registrar el pago."
              value={deliveryFeeText}
              onChange={(e) => setDeliveryFeeText(e.target.value)}
            />
            <TextField
              label={`Descuento (${settings.baseCurrency})`}
              type="text"
              inputMode="numeric"
              placeholder="0"
              value={discountText}
              onChange={(e) => setDiscountText(e.target.value)}
            />
          </div>

          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0E6F55]">
              Total del pedido
            </span>
            <span className="text-xl font-bold font-mono-tabular text-[#0E6F55]">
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

        <div className="fixed bottom-16 md:bottom-0 inset-x-0 md:pl-64 z-20 border-t border-slate-200 bg-white/95 backdrop-blur px-4 py-3">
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
