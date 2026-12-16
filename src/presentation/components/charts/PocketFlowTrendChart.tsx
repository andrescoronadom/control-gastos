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
import type { PocketTimelinePoint } from '../../../domain/services/pocket-analytics';

export interface PocketFlowTrendChartProps {
  points: ReadonlyArray<PocketTimelinePoint>;
  currency: CurrencyCode;
}

export function PocketFlowTrendChart({
  points,
  currency,
}: PocketFlowTrendChartProps) {
  const hasValues = points.some(
    (p) => p.incomesMinor > 0 || p.expensesMinor > 0,
  );

  if (points.length === 0 || !hasValues) {
    return (
      <div className="py-8 text-center text-sm text-[#64748B]">
        No hay movimientos en bolsas dentro del periodo seleccionado.
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 320, height: 220 }}
      >
        <BarChart
          data={[...points]}
          margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#64748B' }}
            tickLine={false}
            axisLine={false}
            minTickGap={16}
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
              name === 'incomesMinor' ? 'Ingresos' : 'Gastos',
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
              value === 'incomesMinor' ? 'Ingresos' : 'Gastos'
            }
            wrapperStyle={{ fontSize: '12px' }}
          />
          <Bar
            dataKey="incomesMinor"
            name="incomesMinor"
            fill="#0E6F55"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="expensesMinor"
            name="expensesMinor"
            fill="#EA580C"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
