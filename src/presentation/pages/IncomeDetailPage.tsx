import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { deleteIncome } from '../../application/incomes/income-service';
import { useDatabase } from '../../app/database-context';
import { formatMoney } from '../../domain/services/money';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card, PaperCard } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { useIncome } from '../hooks/useIncomes';
import { useIncomePockets } from '../hooks/useIncomePockets';
import { PAYMENT_METHOD_LABELS, formatShortDate } from '../labels';
import { useFilterStore } from '../state/filter-store';

export function IncomeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { repos } = useDatabase();
  const { income, isLoading } = useIncome(id);
  const { pocketsById } = useIncomePockets();
  const { buildQueryString } = useFilterStore();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const query = buildQueryString();
  const isOrderPaymentIncome = Boolean(income?.orderId && income?.orderPaymentId);

  if (isLoading) {
    return (
      <AppShell title="Detalle de ingreso" backTo="/movimientos" backLabel="Movimientos">
        <Card className="py-8 text-center text-sm text-[#868C98]">
          Cargando ingreso…
        </Card>
      </AppShell>
    );
  }

  if (!income) {
    return (
      <AppShell title="Detalle de ingreso" backTo="/movimientos" backLabel="Movimientos">
        <Card className="py-8 text-center space-y-3">
          <p className="text-sm font-semibold text-[#111315]">
            No encontramos este ingreso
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

  async function handleConfirmDelete() {
    if (!income) return;
    setBusy(true);
    try {
      await deleteIncome(repos, income.id);
      navigate(`/movimientos${query}`, { replace: true });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell
      title="Detalle de ingreso"
      backTo="/movimientos"
      backLabel="Movimientos"
    >
      <div className="space-y-4 pb-8">
        <PaperCard className="space-y-4">
          <div className="flex items-start justify-between gap-2 border-b border-[#E6E8EC] pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#868C98]">
                {isOrderPaymentIncome
                  ? 'Pago de pedido'
                  : `Ingreso${income.sourceTag ? ` · ${income.sourceTag}` : ''}`}
              </p>
              <h3 className="mt-1 text-xl font-bold text-[#111315]">
                {income.title}
              </h3>
            </div>
            <p className="text-2xl font-bold font-mono-tabular text-[#16A34A]">
              +{formatMoney(income.amountMinor, income.currency)}
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-[#868C98]">Fecha</dt>
              <dd className="font-semibold font-mono-tabular text-[#111315]">
                {formatShortDate(income.occurredOn)}
              </dd>
            </div>
            <div>
              <dt className="text-[#868C98]">Medio de cobro</dt>
              <dd className="font-semibold text-[#111315]">
                {PAYMENT_METHOD_LABELS[income.paymentMethod]}
              </dd>
            </div>
            {income.incomePocketId ? (
              <div>
                <dt className="text-[#868C98]">Bolsa de ingreso</dt>
                <dd className="font-semibold text-[#111315]">
                  {pocketsById.get(income.incomePocketId)?.name ?? 'Bolsa asignada'}
                </dd>
              </div>
            ) : null}
            {income.savedAmountMinor > 0 ? (
              <div className="col-span-2">
                <dt className="text-[#868C98]">Ahorro apartado</dt>
                <dd className="font-semibold font-mono-tabular text-[#16A34A]">
                  {formatMoney(income.savedAmountMinor, income.currency)}
                  {income.savedPct ? ` (${income.savedPct}%)` : ''}
                </dd>
              </div>
            ) : null}
          </dl>

          {income.note ? (
            <div className="pt-3 border-t border-[#E6E8EC] text-xs">
              <p className="text-[#868C98]">Nota</p>
              <p className="mt-0.5 text-[#111315]">{income.note}</p>
            </div>
          ) : null}
        </PaperCard>

        {isOrderPaymentIncome ? (
          <Card className="space-y-3">
            <p className="text-xs text-[#525866]">
              Este ingreso se registró automáticamente desde el cobro de un pedido. Para ver su comprobante o marcar un reembolso, gestiónalo desde el detalle del pedido.
            </p>
            <Link to={`/pedidos/${income.orderId}${query}`} className="block">
              <Button variant="primary" size="lg" fullWidth>
                Ver pedido
              </Button>
            </Link>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <Link to={`/ingresos/${income.id}/editar${query}`} className="block">
              <Button variant="secondary" size="lg" fullWidth>
                <Pencil className="h-4 w-4" aria-hidden="true" />
                <span>Editar</span>
              </Button>
            </Link>
            <Button
              variant="danger"
              size="lg"
              fullWidth
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Eliminar</span>
            </Button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="¿Eliminar este ingreso?"
        description={`Se eliminará definitivamente este ingreso de ${formatMoney(income.amountMinor, income.currency)} (${income.title}).`}
        confirmLabel="Eliminar definitivamente"
        busy={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </AppShell>
  );
}
