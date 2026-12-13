import { useState } from 'react';
import { AppShell } from '../components/layout/AppShell';
import { Card } from '../components/ui/Card';
import { StatusBadge } from '../components/ui/StatusBadge';
import { formatMoney, formatSignedMoney } from '../../domain/services/money';

type DashboardTab = 'expenses' | 'pnl';

export function DashboardPage() {
  const [tab, setTab] = useState<DashboardTab>('expenses');

  return (
    <AppShell
      title="Tableros"
      subtitle="Estadísticas de gastos y cruce Ganancias y Pérdidas (P&L)"
    >
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Vistas del tablero"
          className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#EDF1F7] p-1 border border-slate-200"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'expenses'}
            onClick={() => setTab('expenses')}
            className={[
              'min-h-11 md:min-h-9 rounded-xl text-sm font-medium transition-executive cursor-pointer',
              tab === 'expenses'
                ? 'bg-[#0E6F55] text-white font-semibold shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]',
            ].join(' ')}
          >
            Análisis de Gastos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pnl'}
            onClick={() => setTab('pnl')}
            className={[
              'min-h-11 md:min-h-9 rounded-xl text-sm font-medium transition-executive cursor-pointer',
              tab === 'pnl'
                ? 'bg-[#0E6F55] text-white font-semibold shadow-xs'
                : 'text-[#475569] hover:text-[#0F172A]',
            ].join(' ')}
          >
            Ganancias y Pérdidas (P&L)
          </button>
        </div>

        {tab === 'expenses' ? (
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <p className="text-xs text-[#64748B]">Total Gastado</p>
              <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F172A]">
                {formatMoney(0, 'COP')}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-[#64748B]">Promedio Diario</p>
              <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0F172A]">
                {formatMoney(0, 'COP')}
              </p>
            </Card>
            <Card>
              <p className="text-xs text-[#64748B]">Emprendimiento vs. Personal</p>
              <p className="mt-1 text-xl font-bold font-mono-tabular text-[#0E6F55]">
                0% / 0%
              </p>
            </Card>
            <Card>
              <p className="text-xs text-[#64748B]">Categoría #1</p>
              <p className="mt-1 text-sm font-semibold text-[#0F172A]">
                Sin datos aún
              </p>
            </Card>
          </div>
        ) : (
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#475569]">
                Cruce de Caja — Solo grupos de Emprendimiento
              </p>
              <StatusBadge tone="neutral" label="En equilibrio" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3">
                <p className="text-xs text-[#64748B]">Ingresos Cobrados</p>
                <p className="mt-1 text-lg font-bold font-mono-tabular text-[#059669]">
                  {formatMoney(0, 'COP')}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3">
                <p className="text-xs text-[#64748B]">Gastos Operativos</p>
                <p className="mt-1 text-lg font-bold font-mono-tabular text-[#0F172A]">
                  {formatMoney(0, 'COP')}
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3">
                <p className="text-xs text-[#0E6F55] font-medium">
                  Resultado Neto
                </p>
                <p className="mt-1 text-lg font-bold font-mono-tabular text-[#0E6F55]">
                  {formatSignedMoney(0, 'COP')}
                </p>
              </div>
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
