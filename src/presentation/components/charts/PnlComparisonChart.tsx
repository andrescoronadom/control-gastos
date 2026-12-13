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
import { formatMoney, minorToMajor } from '../../../domain/services/money';
import type { PnlTimelinePoint } from '../../../domain/services/pnl-calculator';

export interface PnlComparisonChartProps {
  points: ReadonlyArray<PnlTimelinePoint>;
  currency: CurrencyCode;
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

export function PnlComparisonChart({
  points,
  currency,
}: PnlComparisonChartProps) {
  const hasValues = points.some(
    (p) => p.collectedRevenueMinor > 0 || p.totalExpensesMinor > 0,
  );

  if (points.length === 0 || !hasValues) {
    return (
      <div className="py-8 text-center text-sm text-[#64748B]">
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
              name === 'collectedRevenueMinor'
                ? 'Ingresos cobrados'
                : 'Gastos incluidos',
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
              value === 'collectedRevenueMinor'
                ? 'Ingresos cobrados'
                : 'Gastos incluidos'
            }
            wrapperStyle={{ fontSize: '12px' }}
          />
          <Bar
            dataKey="collectedRevenueMinor"
            name="collectedRevenueMinor"
            fill="#0E6F55"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="totalExpensesMinor"
            name="totalExpensesMinor"
            fill="#EA580C"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
