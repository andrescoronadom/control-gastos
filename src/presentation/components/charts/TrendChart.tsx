import { useId } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CurrencyCode } from '../../../domain/models/common';
import type { TimelinePoint } from '../../../domain/services/analytics-calculator';
import { formatMoney, minorToMajor } from '../../../domain/services/money';

export interface TrendChartProps {
  points: ReadonlyArray<TimelinePoint>;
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

export function TrendChart({ points, currency }: TrendChartProps) {
  const gradientId = useId();
  const hasValues = points.some((p) => p.amountMinor > 0);

  if (points.length === 0 || !hasValues) {
    return (
      <div className="py-8 text-center text-sm text-[#64748B]">
        Aún no hay movimientos en este rango para trazar la tendencia.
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
        <AreaChart
          data={[...points]}
          margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#0E6F55" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#0E6F55" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#64748B' }}
            tickLine={false}
            axisLine={false}
            minTickGap={18}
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
              'Gasto',
            ]}
            contentStyle={{
              borderRadius: '14px',
              border: '1px solid #E2E8F0',
              fontSize: '12px',
              boxShadow: '0 8px 20px rgba(15, 23, 42, 0.08)',
            }}
          />
          <Area
            type="monotone"
            dataKey="amountMinor"
            stroke="#0E6F55"
            strokeWidth={2.5}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
