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
import type { PnlTimelinePoint } from '../../../domain/services/pnl-calculator';

export interface PnlComparisonChartProps {
  points: ReadonlyArray<PnlTimelinePoint>;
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

export function PnlComparisonChart({
  points,
  currency,
}: PnlComparisonChartProps) {
  const hasValues = points.some(
    (p) => p.collectedRevenueMinor > 0 || p.totalExpensesMinor > 0,
  );

  if (points.length === 0 || !hasValues) {
    return (
      <div className="py-8 text-center text-sm text-[#868C98]">
        No hay cobros ni gastos en este periodo para graficar la comparativa.
      </div>
    );
  }

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer
        width="100%"
        height="100%"
        initialDimension={{ width: 320, height: 240 }}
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
              name === 'collectedRevenueMinor'
                ? 'Ingresos cobrados'
                : 'Gastos incluidos',
            ]}
            contentStyle={TOOLTIP_STYLE}
            itemStyle={{ color: '#FFFFFF', fontFamily: 'var(--font-mono)' }}
            labelStyle={{ color: '#9BA1AE', marginBottom: '2px' }}
          />
          <Legend
            formatter={(value) =>
              value === 'collectedRevenueMinor'
                ? 'Ingresos cobrados'
                : 'Gastos incluidos'
            }
            wrapperStyle={{ fontSize: '12px' }}
          />
          <Bar
            dataKey="collectedRevenueMinor"
            name="collectedRevenueMinor"
            fill="#C4F82A"
            radius={[8, 8, 4, 4]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="totalExpensesMinor"
            name="totalExpensesMinor"
            fill="#141517"
            radius={[8, 8, 4, 4]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
