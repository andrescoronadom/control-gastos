import { RefreshCw } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatMoney } from '../../domain/services/money';

export function OrdersPage() {
  return (
    <AppShell
      title="Pedidos"
      subtitle="Órdenes Web (Google Sheets) y pedidos manuales"
      rightSlot={
        <Button variant="secondary" size="md" aria-label="Sincronizar pedidos">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Sincronizar</span>
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <StatusBadge tone="neutral" label="Conexión Sheets por configurar" />
          <span className="text-xs text-[#475569] font-mono-tabular">
            0 pendientes
          </span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Card>
            <p className="text-xs text-[#64748B]">Por cobrar (Cartera)</p>
            <p className="mt-1 text-xl font-bold font-mono-tabular text-[#D97706]">
              {formatMoney(0, 'COP')}
            </p>
          </Card>
          <Card>
            <p className="text-xs text-[#64748B]">Cobrado este mes</p>
            <p className="mt-1 text-xl font-bold font-mono-tabular text-[#059669]">
              {formatMoney(0, 'COP')}
            </p>
          </Card>
        </div>

        <Card className="py-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[#0F172A]">
            Sin pedidos importados o registrados
          </p>
          <p className="text-xs text-[#64748B] max-w-sm mx-auto">
            En la Fase 4 podrás sincronizar directamente las hojas Pedidos y
            Detalle_Pedidos de Google Sheets y registrar anticipos y saldos.
          </p>
        </Card>
      </div>
    </AppShell>
  );
}
