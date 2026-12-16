import { useMemo, useState } from 'react';
import { Layers, PiggyBank, Plus, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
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
import { Card, HeroCard } from '../ui/Card';
import { PastelTile, pocketKindToPastelTone } from '../ui/PastelTile';
import { getIcon } from '../ui/icon-registry';

export interface IncomesPanelProps {
  incomes: ReadonlyArray<Income>;
  referenceYm: string;
  groupId: string;
  currency: CurrencyCode;
  queryString?: string;
}

const CHART_TOOLTIP_STYLE = {
  backgroundColor: '#181A1D',
  border: 'none',
  borderRadius: '14px',
  color: '#FFFFFF',
  fontSize: '12px',
  boxShadow: '0 10px 24px rgba(17,19,21,0.22)',
};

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

  const totalPocketsBalanceMinor = useMemo(
    () =>
      balanceReport.summaries.reduce((sum, s) => sum + s.balanceMinor, 0),
    [balanceReport.summaries],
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
      <HeroCard variant="carbon" className="space-y-3.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9BA1AE]">
              Ingresos del mes
            </p>
            <p className="mt-1 text-2xl sm:text-3xl font-display font-bold font-mono-tabular text-white">
              {formatMoney(summary.totalMinor, currency)}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C4F82A] text-[#111315] text-on-lime px-3 py-1 text-xs font-semibold">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{summary.count} entradas</span>
          </span>
        </div>

        <div className="rounded-2xl bg-white/10 border border-white/10 p-3 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-white/85">
              <PiggyBank className="h-4 w-4 text-[#C4F82A]" aria-hidden="true" />
              <span>Ahorro del mes</span>
            </span>
            <span className="font-bold font-mono-tabular text-[#C4F82A]">
              {formatMoney(summary.savedMinor, currency)}
              {summary.savedPct !== null ? ` (${summary.savedPct}%)` : ''}
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#C4F82A] transition-executive"
              style={{
                width: `${Math.min(100, Math.max(0, summary.savedPct ?? 0))}%`,
              }}
            />
          </div>
        </div>
      </HeroCard>

      <Link to={`/ingresos/nuevo${queryString}`} className="block">
        <Button variant="primary" size="lg" fullWidth>
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>Nuevo ingreso</span>
        </Button>
      </Link>

      {/* Bolsas de ingreso en tarjetas Pastel Tile */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#868C98]">
            Bolsas de ingreso
          </h3>
          <Link
            to="/perfil/bolsas"
            className="text-xs font-semibold text-[#111315] underline decoration-[#C4F82A] decoration-2 underline-offset-2"
          >
            Administrar
          </Link>
        </div>

        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
          role="group"
          aria-label="Filtrar por bolsa de ingreso"
        >
          <PastelTile
            tone="neutral"
            icon={Layers}
            title="Todas"
            amountText={`${totalPocketsBalanceMinor < 0 ? '-' : ''}${formatMoney(
              Math.abs(totalPocketsBalanceMinor),
              currency,
            )}`}
            subtitle="Consolidado"
            selected={selectedPocketId === 'all'}
            onClick={() => setSelectedPocketId('all')}
            className="min-h-[104px]"
          />

          {activePockets.map((pocket, idx) => {
            const stat = balanceReport.byPocketId.get(pocket.id);
            const balanceMinor = stat?.balanceMinor ?? 0;
            const Icon = getIcon(pocket.icon);
            return (
              <PastelTile
                key={pocket.id}
                tone={pocketKindToPastelTone(pocket.kind, idx)}
                icon={Icon}
                title={pocket.name}
                amountText={`${balanceMinor < 0 ? '-' : ''}${formatMoney(
                  Math.abs(balanceMinor),
                  currency,
                )}`}
                selected={selectedPocketId === pocket.id}
                onClick={() => setSelectedPocketId(pocket.id)}
                className="min-h-[104px]"
              />
            );
          })}
        </div>
      </Card>

      <Card className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#868C98]">
          Entradas del mes
          {selectedPocketId !== 'all' && pocketsById.get(selectedPocketId)
            ? ` · ${pocketsById.get(selectedPocketId)?.name}`
            : ''}
        </h3>
        {monthEntries.length === 0 ? (
          <p className="text-xs text-[#868C98]">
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
                  className="flex items-center justify-between gap-3 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3.5 py-2.5 hover:bg-[#F0F2F5] transition-executive"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111315] truncate">
                      {entry.title}
                    </p>
                    <p className="text-xs text-[#525866]">
                      {formatShortDate(entry.occurredOn)}
                      {pocketName ? ` · ${pocketName}` : ''}
                      {entry.savedAmountMinor > 0
                        ? ` · Ahorro ${formatMoney(entry.savedAmountMinor, entry.currency)}`
                        : ''}
                    </p>
                  </div>
                  <span className="text-sm font-bold font-mono-tabular text-[#16A34A] shrink-0">
                    +{formatMoney(entry.amountMinor, entry.currency)}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      {/* Gráfica 1: Ingresos últimos 6 meses (Capsule bars con barra foco Lime) */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#868C98]">
              Ingresos (6 meses)
            </p>
            <p className="text-lg font-display font-bold font-mono-tabular text-[#111315]">
              {formatMoney(summary.totalMinor, currency)}
            </p>
          </div>
          <span className="text-xs text-[#868C98] font-mono-tabular">
            {series[0]?.ym} – {series[series.length - 1]?.ym}
          </span>
        </div>

        {!hasMonthlyIncome ? (
          <p className="py-6 text-center text-xs text-[#868C98]">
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
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E8EC" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#868C98' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatAxisMoney(Number(v), currency)}
                  tick={{ fontSize: 11, fill: '#868C98' }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                />
                <Tooltip
                  formatter={(value) => [
                    formatMoney(Number(value ?? 0), currency),
                    'Ingresos',
                  ]}
                  contentStyle={CHART_TOOLTIP_STYLE}
                  itemStyle={{ color: '#FFFFFF', fontFamily: 'var(--font-mono)' }}
                  labelStyle={{ color: '#9BA1AE', marginBottom: '2px' }}
                />
                <Bar
                  dataKey="incomeMinor"
                  radius={[8, 8, 8, 8]}
                  isAnimationActive={false}
                >
                  {series.map((entry, idx) => (
                    <Cell
                      key={entry.ym}
                      fill={idx === series.length - 1 ? '#C4F82A' : '#D0D4DC'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      {/* Gráfica 2: Ahorro acumulado últimos 6 meses */}
      <Card className="space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#868C98]">
            Ahorro acumulado (6 meses)
          </p>
          <p className="text-lg font-display font-bold font-mono-tabular text-[#111315]">
            {formatMoney(
              series[series.length - 1]?.cumulativeSavedMinor ?? 0,
              currency,
            )}
          </p>
        </div>

        {!hasSavedHistory ? (
          <p className="py-4 text-center text-xs text-[#868C98]">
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
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E8EC" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#868C98' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatAxisMoney(Number(v), currency)}
                  tick={{ fontSize: 11, fill: '#868C98' }}
                  tickLine={false}
                  axisLine={false}
                  width={48}
                />
                <Tooltip
                  formatter={(value) => [
                    formatMoney(Number(value ?? 0), currency),
                    'Acumulado',
                  ]}
                  contentStyle={CHART_TOOLTIP_STYLE}
                  itemStyle={{ color: '#FFFFFF', fontFamily: 'var(--font-mono)' }}
                  labelStyle={{ color: '#9BA1AE', marginBottom: '2px' }}
                />
                <Bar
                  dataKey="cumulativeSavedMinor"
                  radius={[8, 8, 8, 8]}
                  isAnimationActive={false}
                >
                  {series.map((entry, idx) => (
                    <Cell
                      key={entry.ym}
                      fill={idx === series.length - 1 ? '#141517' : '#D0D4DC'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}
