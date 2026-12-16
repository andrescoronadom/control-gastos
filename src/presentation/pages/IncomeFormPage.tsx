import { Link, useNavigate, useParams } from 'react-router-dom';
import { IncomeForm } from '../components/incomes/IncomeForm';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useIncome } from '../hooks/useIncomes';
import { useFilterStore } from '../state/filter-store';

export function IncomeFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { income, isLoading } = useIncome(id);
  const { buildQueryString } = useFilterStore();
  const query = buildQueryString();

  if (isEditing && isLoading) {
    return (
      <AppShell title="Editar ingreso" backTo={id ? `/ingresos/${id}` : '/movimientos'} backLabel="Volver">
        <Card className="py-8 text-center text-sm text-[#64748B]">
          Cargando ingreso…
        </Card>
      </AppShell>
    );
  }

  if (isEditing && income?.orderPaymentId && income.orderId) {
    return (
      <AppShell
        title="Ingreso de pedido"
        subtitle="Vinculado al cobro de un pedido"
        backTo={`/ingresos/${income.id}${query}`}
        backLabel="Volver"
      >
        <Card className="space-y-4">
          <p className="text-sm text-[#475569]">
            Este ingreso se generó automáticamente al registrar el pago de un pedido y se administra desde el detalle del pedido.
          </p>
          <Link to={`/pedidos/${income.orderId}${query}`} className="block">
            <Button variant="primary" size="lg" fullWidth>
              Ir al pedido
            </Button>
          </Link>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={isEditing ? 'Editar ingreso' : 'Nuevo ingreso'}
      subtitle={isEditing ? 'Actualiza los datos del ingreso' : 'Registra entradas y aparta tu ahorro'}
      backTo={isEditing && id ? `/ingresos/${id}` : '/'}
      backLabel={isEditing ? 'Volver' : 'Inicio'}
    >
      <IncomeForm
        editingIncome={isEditing ? income : undefined}
        onSaved={
          isEditing && id
            ? () => navigate(`/ingresos/${id}${query}`, { replace: true })
            : undefined
        }
      />
    </AppShell>
  );
}
