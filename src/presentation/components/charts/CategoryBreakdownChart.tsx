import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';
import type { CurrencyCode } from '../../../domain/models/common';
import type { CategoryBreakdownItem } from '../../../domain/services/analytics-calculator';
import { formatMoney } from '../../../domain/services/money';
import { getIcon } from '../ui/icon-registry';

export interface CategoryBreakdownChartProps {
  items: ReadonlyArray<CategoryBreakdownItem>;
  totalMinor: number;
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

export function CategoryBreakdownChart({
  items,
  totalMinor,
  currency,
}: CategoryBreakdownChartProps) {
  if (items.length === 0 || totalMinor <= 0) {
    return (
      <div className="py-8 text-center text-sm text-[#868C98]">
        No hay gastos registrados en este rango para mostrar por categoría.
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-[220px_1fr] md:items-center">
      <div className="relative h-56 w-full">
        <ResponsiveContainer
          width="100%"
          height="100%"
          initialDimension={{ width: 220, height: 220 }}
        >
          <PieChart>
            <Pie
              data={[...items]}
              dataKey="amountMinor"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={56}
              outerRadius={82}
              paddingAngle={3}
              isAnimationActive={false}
            >
              {items.map((entry) => (
                <Cell key={entry.categoryId} fill={entry.color} stroke="none" />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => formatMoney(Number(value ?? 0), currency)}
              contentStyle={TOOLTIP_STYLE}
              itemStyle={{ color: '#FFFFFF', fontFamily: 'var(--font-mono)' }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#868C98]">
            Total
          </span>
          <span className="text-sm font-display font-bold font-mono-tabular text-[#111315]">
            {formatMoney(totalMinor, currency)}
          </span>
        </div>
      </div>

      <ul className="space-y-2.5" aria-label="Desglose de gastos por categoría">
        {items.map((item) => {
          const Icon = getIcon(item.icon);
          return (
            <li
              key={item.categoryId}
              className="flex items-center justify-between gap-3 rounded-2xl bg-[#F4F5F7] px-3 py-2.5 border border-[#E6E8EC]/80"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: item.color }}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111315] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#525866] font-mono-tabular">
                    {item.pct.toFixed(1)}%
                  </p>
                </div>
              </div>
              <span className="text-sm font-bold font-mono-tabular text-[#111315] shrink-0">
                {formatMoney(item.amountMinor, currency)}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
