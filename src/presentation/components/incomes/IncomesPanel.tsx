import { useMemo } from 'react';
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
import { formatMoney, minorToMajor } from '../../../domain/services/money';
import { formatShortDate } from '../../labels';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

export interface IncomesPanelProps {
  incomes: ReadonlyArray<Income>;
  referenceYm: string;
  groupId: string;
  currency: CurrencyCode;
  queryString?: string;
}

function formatAxisMoney(value: number, currency: CurrencyCode): string {
  const major = minorToMajor(value, currency);
  if (major === 0) return '0';
  if (Math.abs(major) >= 1_000_000) {
    return `${(major / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(major) >= 1_000) {
    return `${Math.round(major / 1_000)}k`;
  }
  return String(Math.round(major));
}

export function IncomesPanel({
  incomes,
  referenceYm,
  groupId,
  currency,
  queryString = '',
}: IncomesPanelProps) {
  const summary = useMemo(
    () => summarizeIncomesForMonth(incomes, referenceYm, groupId),
    [incomes, referenceYm, groupId],
  );

  const monthEntries = useMemo(
    () =>
      incomes.filter(
        (inc) =>
          (groupId === 'all' || inc.groupId === groupId) &&
          inc.occurredOn.startsWith(referenceYm),
      ),
    [incomes, referenceYm, groupId],
  );

  const series = useMemo(
    () => buildSixMonthIncomeSeries(incomes, referenceYm, groupId, 6),
    [incomes, referenceYm, groupId],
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

      <Card className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
          Entradas del mes
        </h3>
        {monthEntries.length === 0 ? (
          <p className="text-xs text-[#64748B]">
            Aún no hay ingresos registrados en este mes.
          </p>
        ) : (
          <div className="space-y-2">
            {monthEntries.map((entry) => (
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
                    {entry.savedAmountMinor > 0
                      ? ` · Ahorro ${formatMoney(entry.savedAmountMinor, entry.currency)}`
                      : ''}
                  </p>
                </div>
                <span className="text-sm font-bold font-mono-tabular text-[#059669] shrink-0">
                  +{formatMoney(entry.amountMinor, entry.currency)}
                </span>
              </Link>
            ))}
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
