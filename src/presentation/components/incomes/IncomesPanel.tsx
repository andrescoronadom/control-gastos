import { useMemo, useState } from 'react';
import { PiggyBank, Plus, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CurrencyCode } from '../../../domain/models/common';
import type { Income } from '../../../domain/models/income';
import {
  buildSixMonthIncomeSeries,
  summarizeIncomesForMonth,
} from '../../../domain/services/income-summary';
import { formatAxisMoney, formatMoney } from '../../../domain/services/money';
import { useIncomePockets } from '../../hooks/useIncomePockets';
import { formatShortDate } from '../../labels';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { getIcon } from '../ui/icon-registry';

export interface IncomesPanelProps {
  incomes: ReadonlyArray<Income>;
  referenceYm: string;
  groupId: string;
  currency: CurrencyCode;
  queryString?: string;
}

export function IncomesPanel({
  incomes,
  referenceYm,
  groupId,
  currency,
  queryString = '',
}: IncomesPanelProps) {
  const { activePockets, pocketsById, balanceReport } = useIncomePockets();
  const [selectedPocketId, setSelectedPocketId] = useState<string>('all');

  const pocketScopedIncomes = useMemo(
    () =>
      selectedPocketId === 'all'
        ? incomes
        : incomes.filter((inc) => inc.incomePocketId === selectedPocketId),
    [incomes, selectedPocketId],
  );

  const summary = useMemo(
    () => summarizeIncomesForMonth(pocketScopedIncomes, referenceYm, groupId),
    [pocketScopedIncomes, referenceYm, groupId],
  );

  const monthEntries = useMemo(
    () =>
      pocketScopedIncomes.filter(
        (inc) =>
          (groupId === 'all' || inc.groupId === groupId) &&
          inc.occurredOn.startsWith(referenceYm),
      ),
    [pocketScopedIncomes, referenceYm, groupId],
  );

  const series = useMemo(
    () => buildSixMonthIncomeSeries(pocketScopedIncomes, referenceYm, groupId, 6),
    [pocketScopedIncomes, referenceYm, groupId],
  );

  const hasMonthlyIncome = series.some((p) => p.incomeMinor > 0);
  const hasSavedHistory = series.some((p) => p.cumulativeSavedMinor > 0);

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#64748B]">
              Ingresos del mes
            </p>
            <p className="mt-1 text-2xl font-bold font-mono-tabular text-[#0F172A]">
              {formatMoney(summary.totalMinor, currency)}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-semibold text-[#059669]">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{summary.count} entradas</span>
          </span>
        </div>

        <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#475569]">
              <PiggyBank className="h-4 w-4 text-[#0E6F55]" aria-hidden="true" />
              <span>Ahorro del mes</span>
            </span>
            <span className="font-bold font-mono-tabular text-[#0E6F55]">
              {formatMoney(summary.savedMinor, currency)}
              {summary.savedPct !== null ? ` (${summary.savedPct}%)` : ''}
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0E6F55] transition-executive"
              style={{
                width: `${Math.min(100, Math.max(0, summary.savedPct ?? 0))}%`,
              }}
            />
          </div>
        </div>
      </Card>

      <Link to={`/ingresos/nuevo${queryString}`} className="block">
        <Button variant="primary" size="lg" fullWidth>
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>Nuevo ingreso</span>
        </Button>
      </Link>

      {/* Bolsas de ingreso */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Bolsas de ingreso
          </h3>
          <Link
            to="/perfil/bolsas"
            className="text-xs font-semibold text-[#0E6F55] hover:underline"
          >
            Administrar
          </Link>
        </div>

        <div
          className="flex gap-2 overflow-x-auto pb-1"
          role="group"
          aria-label="Filtrar por bolsa de ingreso"
        >
          <button
            type="button"
            onClick={() => setSelectedPocketId('all')}
            className={[
              'min-h-10 px-3.5 rounded-2xl text-xs font-medium shrink-0 border transition-executive cursor-pointer',
              selectedPocketId === 'all'
                ? 'bg-[#0E6F55] text-white border-[#0E6F55] font-semibold'
                : 'bg-[#F8FAFC] text-[#475569] border-slate-200 hover:text-[#0F172A]',
            ].join(' ')}
          >
            Todas
          </button>
          {activePockets.map((pocket) => {
            const selected = selectedPocketId === pocket.id;
            const stat = balanceReport.byPocketId.get(pocket.id);
            const balanceMinor = stat?.balanceMinor ?? 0;
            const Icon = getIcon(pocket.icon);
            return (
              <button
                key={pocket.id}
                type="button"
                onClick={() => setSelectedPocketId(pocket.id)}
                style={selected ? { borderColor: pocket.color } : undefined}
                className={[
                  'inline-flex items-center gap-2 min-h-10 px-3 rounded-2xl text-left text-xs shrink-0 border transition-executive cursor-pointer',
                  selected
                    ? 'bg-emerald-50/70 text-[#0F172A] border-2 font-semibold'
                    : 'bg-[#F8FAFC] text-[#475569] border-slate-200 hover:text-[#0F172A]',
                ].join(' ')}
              >
                <Icon
                  className="h-3.5 w-3.5 shrink-0"
                  style={{ color: pocket.color }}
                  aria-hidden="true"
                />
                <span>{pocket.name}</span>
                <span
                  className={[
                    'font-mono-tabular font-bold',
                    balanceMinor < 0 ? 'text-[#DC2626]' : 'text-[#059669]',
                  ].join(' ')}
                >
                  {balanceMinor < 0 ? '-' : ''}
                  {formatMoney(Math.abs(balanceMinor), currency)}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
          Entradas del mes
          {selectedPocketId !== 'all' && pocketsById.get(selectedPocketId)
            ? ` · ${pocketsById.get(selectedPocketId)?.name}`
            : ''}
        </h3>
        {monthEntries.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Aún no hay ingresos registrados en este mes.
          </p>
        ) : (
          <div className="space-y-2">
            {monthEntries.map((entry) => {
              const pocketName = entry.incomePocketId
                ? pocketsById.get(entry.incomePocketId)?.name
                : undefined;
              return (
                <Link
                  key={entry.id}
                  to={`/ingresos/${entry.id}${queryString}`}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 px-3.5 py-2.5 hover:bg-slate-100 transition-executive"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {entry.title}
                    </p>
                    <p className="text-xs text-[#64748B]">
                      {formatShortDate(entry.occurredOn)}
                      {pocketName ? ` · ${pocketName}` : ''}
                      {entry.savedAmountMinor > 0
                        ? ` · Ahorro ${formatMoney(entry.savedAmountMinor, entry.currency)}`
                        : ''}
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono-tabular text-[#059669] shrink-0">
                    +{formatMoney(entry.amountMinor, entry.currency)}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      {/* Gráfica 1: Ingresos últimos 6 meses */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
              Ingresos (6 meses)
            </p>
            <p className="text-lg font-bold font-mono-tabular text-[#0E6F55]">
              {formatMoney(summary.totalMinor, currency)}
            </p>
          </div>
          <span className="text-xs text-[#64748B] font-mono-tabular">
            {series[0]?.ym} – {series[series.length - 1]?.ym}
          </span>
        </div>

        {!hasMonthlyIncome ? (
          <p className="py-6 text-center text-xs text-[#64748B]">
            Registra ingresos para visualizar el comparativo de los últimos 6 meses.
          </p>
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 320, height: 176 }}
            >
              <BarChart
                data={series}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatAxisMoney(Number(v), currency)}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                />
                <Tooltip
                  formatter={(value) => [
                    formatMoney(Number(value ?? 0), currency),
                    'Ingresos',
                  ]}
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="incomeMinor"
                  fill="#0E6F55"
                  radius={[8, 8, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Gráfica 2: Ahorro acumulado últimos 6 meses */}
      <Card className="space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
            Ahorro acumulado (6 meses)
          </p>
          <p className="text-lg font-bold font-mono-tabular text-[#0F172A]">
            {formatMoney(
              series[series.length - 1]?.cumulativeSavedMinor ?? 0,
              currency,
            )}
          </p>
        </div>

        {!hasSavedHistory ? (
          <p className="py-4 text-center text-xs text-[#64748B]">
            Al anotar un ingreso, aparta un porcentaje o monto para ahorrar y aquí verás cuánto acumulas.
          </p>
        ) : (
          <div className="h-44 w-full">
            <ResponsiveContainer
              width="100%"
              height="100%"
              initialDimension={{ width: 320, height: 176 }}
            >
              <BarChart
                data={series}
                margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatAxisMoney(Number(v), currency)}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                />
                <Tooltip
                  formatter={(value) => [
                    formatMoney(Number(value ?? 0), currency),
                    'Acumulado',
                  ]}
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="cumulativeSavedMinor"
                  fill="#10B981"
                  radius={[8, 8, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}
