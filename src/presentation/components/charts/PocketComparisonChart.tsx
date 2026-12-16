import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CurrencyCode } from '../../../domain/models/common';
import { formatAxisMoney, formatMoney } from '../../../domain/services/money';
import type { PocketAnalyticsRow } from '../../../domain/services/pocket-analytics';

export interface PocketComparisonChartProps {
  rows: ReadonlyArray<PocketAnalyticsRow>;
  currency: CurrencyCode;
}

export function PocketComparisonChart({
  rows,
  currency,
}: PocketComparisonChartProps) {
  const hasValues = rows.some(
    (r) => r.periodIncomesMinor > 0 || r.periodExpensesMinor > 0,
  );

  if (rows.length === 0 || !hasValues) {
    return (
      <div className="py-8 text-center text-sm text-[#64748B]">
        No hay entradas ni gastos asociados a bolsas en este periodo.
      </div>
    );
  }

  const data = rows.map((row) => ({
    name: row.pocket.name,
    periodIncomesMinor: row.periodIncomesMinor,
    periodExpensesMinor: row.periodExpensesMinor,
  }));

  return (
    <div className="h-60 w-full">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 320, height: 240 }}
      >
        <BarChart data={data} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: '#64748B' }}
            tickLine={false}
            axisLine={false}
            interval={0}
          />
          <YAxis
            tickFormatter={(v) => formatAxisMoney(Number(v), currency)}
            tick={{ fontSize: 11, fill: '#64748B' }}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip
            formatter={(value, name) => [
              formatMoney(Number(value ?? 0), currency),
              name === 'periodIncomesMinor' ? 'Ingresos' : 'Gastos',
            ]}
            contentStyle={{
              borderRadius: '14px',
              border: '1px solid #E2E8F0',
              fontSize: '12px',
              boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)',
            }}
          />
          <Legend
            formatter={(value) =>
              value === 'periodIncomesMinor' ? 'Ingresos' : 'Gastos'
            }
            wrapperStyle={{ fontSize: '12px' }}
          />
          <Bar
            dataKey="periodIncomesMinor"
            name="periodIncomesMinor"
            fill="#0E6F55"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="periodExpensesMinor"
            name="periodExpensesMinor"
            fill="#EA580C"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
