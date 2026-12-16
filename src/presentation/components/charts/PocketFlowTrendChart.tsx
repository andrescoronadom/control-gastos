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

const TOOLTIP_STYLE = {
  backgroundColor: '#181A1D',
  border: 'none',
  borderRadius: '14px',
  color: '#FFFFFF',
  fontSize: '12px',
  boxShadow: '0 10px 24px rgba(17, 19, 21, 0.22)',
};

export function PocketFlowTrendChart({
  points,
  currency,
}: PocketFlowTrendChartProps) {
  const hasValues = points.some(
    (p) => p.incomesMinor > 0 || p.expensesMinor > 0,
  );

  if (points.length === 0 || !hasValues) {
    return (
      <div className="py-8 text-center text-sm text-[#868C98]">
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
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E6E8EC" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#868C98' }}
            tickLine={false}
            axisLine={false}
            minTickGap={16}
          />
          <YAxis
            tickFormatter={(v) => formatAxisMoney(Number(v), currency)}
            tick={{ fontSize: 11, fill: '#868C98' }}
            tickLine={false}
            axisLine={false}
            width={48}
          />
          <Tooltip
            formatter={(value, name) => [
              formatMoney(Number(value ?? 0), currency),
              name === 'incomesMinor' ? 'Ingresos' : 'Gastos',
            ]}
            contentStyle={TOOLTIP_STYLE}
            itemStyle={{ color: '#FFFFFF', fontFamily: 'var(--font-mono)' }}
            labelStyle={{ color: '#9BA1AE', marginBottom: '2px' }}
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
            fill="#C4F82A"
            radius={[8, 8, 4, 4]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="expensesMinor"
            name="expensesMinor"
            fill="#141517"
            radius={[8, 8, 4, 4]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
