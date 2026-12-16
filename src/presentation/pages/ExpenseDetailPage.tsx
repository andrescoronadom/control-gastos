import { useState } from 'react';
import { Maximize2, Pencil, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteExpense } from '../../application/expenses/expense-service';
import { useDatabase } from '../../app/database-context';
import { formatMoney } from '../../domain/services/money';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card, PaperCard } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { getIcon } from '../components/ui/icon-registry';
import { Sheet } from '../components/ui/Sheet';
import { useCategories } from '../hooks/useCategories';
import { useExpense } from '../hooks/useExpenses';
import { useGroups } from '../hooks/useGroups';
import { useIncomePockets } from '../hooks/useIncomePockets';
import { useReceipt } from '../hooks/useReceipt';
import {
  EXPENSE_SOURCE_LABELS,
  PAYMENT_METHOD_LABELS,
  formatDayHeader,
} from '../labels';
import { useFilterStore } from '../state/filter-store';

export function ExpenseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { repos } = useDatabase();
  const { buildQueryString } = useFilterStore();
  const { expense, isLoading } = useExpense(id);
  const { receipt, imageUrl } = useReceipt(expense?.receiptId);
  const { allGroups } = useGroups();
  const { allCategories } = useCategories();
  const { pocketsById } = useIncomePockets();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const query = buildQueryString();

  if (isLoading) {
    return (
      <AppShell
        title="Detalle de gasto"
        backTo="/movimientos"
        backLabel="Movimientos"
      >
        <Card className="py-8 text-center text-sm text-[#868C98]">
          Cargando detalle…
        </Card>
      </AppShell>
    );
  }

  if (!expense) {
    return (
      <AppShell
        title="Detalle de gasto"
        backTo="/movimientos"
        backLabel="Movimientos"
      >
        <Card className="py-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#111315]">
            No encontramos este gasto
          </p>
          <Link to={`/movimientos${query}`}>
            <Button variant="secondary" size="md">
              Volver a Movimientos
            </Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  const firstAlloc = expense.allocations[0];
  const group = firstAlloc
    ? allGroups.find((g) => g.id === firstAlloc.groupId)
    : undefined;
  const category = firstAlloc
    ? allCategories.find((c) => c.id === firstAlloc.categoryId)
    : undefined;
  const pocket = expense?.incomePocketId
    ? pocketsById.get(expense.incomePocketId)
    : undefined;
  const PocketIcon = getIcon(pocket?.icon ?? 'wallet');
  const GroupIcon = getIcon(group?.icon ?? 'wallet');
  const CategoryIcon = getIcon(category?.icon ?? 'circle-ellipsis');

  const formattedCreatedAt = new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(expense.createdAt));

  async function handleConfirmDelete() {
    if (!expense) return;
    setBusy(true);
    try {
      await deleteExpense(repos, expense.id);
      navigate(`/movimientos${query}`);
    } finally {
      setBusy(false);
      setConfirmDelete(false);
    }
  }

  return (
    <AppShell
      title="Detalle de gasto"
      backTo="/movimientos"
      backLabel="Movimientos"
    >
      <div className="space-y-4">
        {/* Excepción de legibilidad Nivel 3: papel digital claro */}
        <PaperCard className="space-y-4">
          <div className="border-b border-[#E6E8EC] pb-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#868C98]">
              Comprobante de gasto
            </p>
            <h3 className="mt-1 text-xl font-bold text-[#111315]">
              {expense.merchant}
            </h3>
            <p className="mt-2 text-3xl font-bold font-mono-tabular text-[#111315]">
              {formatMoney(expense.totalAmountMinor, expense.currency)}
            </p>
            {expense.taxAmountMinor && expense.taxAmountMinor > 0 ? (
              <p className="mt-1 text-xs font-mono-tabular text-[#525866]">
                Incluye IVA / impuesto:{' '}
                {formatMoney(expense.taxAmountMinor, expense.currency)}
              </p>
            ) : null}
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-[#868C98]">Fecha de compra</dt>
              <dd className="font-medium capitalize text-[#111315]">
                {formatDayHeader(expense.occurredOn)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#868C98]">Método de pago</dt>
              <dd className="font-medium text-[#111315]">
                {PAYMENT_METHOD_LABELS[expense.paymentMethod]}
              </dd>
            </div>
            {pocket ? (
              <div>
                <dt className="text-xs text-[#868C98]">Bolsa de ingreso</dt>
                <dd className="font-medium inline-flex items-center gap-1.5 mt-0.5 text-[#111315]">
                  <PocketIcon
                    className="h-4 w-4"
                    style={{ color: pocket.color }}
                    aria-hidden="true"
                  />
                  <span>{pocket.name}</span>
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-xs text-[#868C98]">Grupo</dt>
              <dd className="font-medium inline-flex items-center gap-1.5 mt-0.5 text-[#111315]">
                <GroupIcon
                  className="h-4 w-4"
                  style={{ color: group?.color ?? '#141517' }}
                  aria-hidden="true"
                />
                <span>{group?.name ?? 'Sin grupo'}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#868C98]">Categoría</dt>
              <dd className="font-medium inline-flex items-center gap-1.5 mt-0.5 text-[#111315]">
                <CategoryIcon
                  className="h-4 w-4"
                  style={{ color: category?.color ?? '#868C98' }}
                  aria-hidden="true"
                />
                <span>{category?.name ?? 'Sin categoría'}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#868C98]">Origen</dt>
              <dd className="font-medium text-[#111315]">
                {EXPENSE_SOURCE_LABELS[expense.source]}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#868C98]">Registrado el</dt>
              <dd className="font-medium font-mono-tabular text-xs text-[#111315]">
                {formattedCreatedAt}
              </dd>
            </div>
          </dl>

          {expense.items && expense.items.length > 0 ? (
            <div className="pt-3 border-t border-[#E6E8EC] space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#868C98]">
                Ítems registrados ({expense.items.length})
              </p>
              <ul className="divide-y divide-[#E6E8EC] text-xs">
                {expense.items.map((item, idx) => (
                  <li
                    key={`${item.description}-${idx}`}
                    className="py-1.5 flex items-center justify-between gap-2"
                  >
                    <span className="text-[#111315]">{item.description}</span>
                    <span className="font-mono-tabular font-semibold text-[#111315]">
                      {formatMoney(item.totalPriceMinor, expense.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {expense.note ? (
            <div className="pt-3 border-t border-[#E6E8EC]">
              <p className="text-xs text-[#868C98]">Nota</p>
              <p className="mt-1 text-sm text-[#111315]">{expense.note}</p>
            </div>
          ) : null}
        </PaperCard>

        {/* Factura adjunta */}
        {receipt && imageUrl ? (
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#111315]">
                  Foto de la factura
                </h3>
                <p className="text-xs text-[#868C98] font-mono-tabular">
                  {Math.round(receipt.sizeBytes / 1024)} KB · {receipt.width}×
                  {receipt.height}
                </p>
              </div>
              <Button
                variant="secondary"
                size="md"
                onClick={() => setZoomOpen(true)}
              >
                <Maximize2 className="h-4 w-4" aria-hidden="true" />
                <span>Ampliar factura</span>
              </Button>
            </div>
            <img
              src={imageUrl}
              alt="Comprobante de compra"
              className="w-full max-h-56 object-contain rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC]"
            />
          </Card>
        ) : null}

        <Link to={`/gastos/${expense.id}/editar${query}`} className="block">
          <Button variant="primary" size="lg" fullWidth>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            <span>Editar</span>
          </Button>
        </Link>

        {/* Zona de riesgo aislada (P2) */}
        <Card className="border-red-200 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
            Zona de riesgo
          </p>
          <Button
            variant="danger"
            size="md"
            fullWidth
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Eliminar gasto</span>
          </Button>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="¿Eliminar este gasto?"
        description={`Se eliminará definitivamente este gasto de ${formatMoney(expense.totalAmountMinor, expense.currency)} en ${expense.merchant}.`}
        confirmLabel="Eliminar definitivamente"
        busy={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleConfirmDelete}
      />

      <Sheet
        open={zoomOpen}
        onClose={() => setZoomOpen(false)}
        title="Factura adjunta"
      >
        {imageUrl ? (
          <img
            src={imageUrl}
            alt="Factura ampliada"
            className="w-full max-h-[70dvh] object-contain rounded-2xl bg-[#F4F5F7]"
          />
        ) : null}
      </Sheet>
    </AppShell>
  );
}
