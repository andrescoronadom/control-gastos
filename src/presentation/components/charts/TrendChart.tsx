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
import type { TimelinePoint } from '../../../domain/services/analytics-calculator';
import { formatAxisMoney, formatMoney } from '../../../domain/services/money';

export interface TrendChartProps {
  points: ReadonlyArray<TimelinePoint>;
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

export function TrendChart({ points, currency }: TrendChartProps) {
  const hasValues = points.some((p) => p.amountMinor > 0);

  if (points.length === 0 || !hasValues) {
    return (
      <div className="py-8 text-center text-sm text-[#868C98]">
        Aún no hay movimientos en este rango para trazar la tendencia.
      </div>
    );
  }

  let focusIdx = points.length - 1;
  let maxVal = -1;
  points.forEach((p, idx) => {
    if (p.amountMinor >= maxVal && p.amountMinor > 0) {
      maxVal = p.amountMinor;
      focusIdx = idx;
    }
  });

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
            minTickGap={18}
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
              'Gasto',
            ]}
            contentStyle={TOOLTIP_STYLE}
            itemStyle={{ color: '#FFFFFF', fontFamily: 'var(--font-mono)' }}
            labelStyle={{ color: '#9BA1AE', marginBottom: '2px' }}
            cursor={{ fill: 'rgba(20, 21, 23, 0.04)' }}
          />
          <Bar
            dataKey="amountMinor"
            radius={[8, 8, 8, 8]}
            isAnimationActive={false}
          >
            {points.map((entry, idx) => (
              <Cell
                key={entry.label + idx}
                fill={idx === focusIdx ? '#C4F82A' : '#D0D4DC'}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
