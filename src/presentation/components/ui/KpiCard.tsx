import type { ComponentType, ReactNode } from 'react';
import { IconBadge, type IconBadgeVariant } from './IconBadge';
import type { PastelTone } from './PastelTile';

export interface KpiCardProps {
  label: string;
  value: string;
  caption?: string;
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  iconVariant?: IconBadgeVariant;
  pastelTone?: PastelTone;
  badge?: ReactNode;
  valueClassName?: string;
  className?: string;
}

export function KpiCard({
  label,
  value,
  caption,
  icon,
  iconVariant = 'soft-square',
  pastelTone,
  badge,
  valueClassName = 'text-[#111315]',
  className = '',
}: KpiCardProps) {
  return (
    <div
      className={[
        'rounded-3xl bg-white border border-[#E6E8EC]/80 p-3.5 sm:p-4 shadow-[var(--shadow-card)] flex flex-col justify-between gap-2',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex items-start justify-between gap-2">
        {icon ? (
          <IconBadge
            variant={iconVariant}
            pastelTone={pastelTone}
            size="sm"
            icon={icon}
          />
        ) : (
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#868C98]">
            {label}
          </span>
        )}
        {badge ? <div className="shrink-0">{badge}</div> : null}
      </div>

      <div className="min-w-0">
        <p
          className={[
            'text-lg sm:text-xl font-display font-bold font-mono-tabular truncate',
            valueClassName,
          ].join(' ')}
        >
          {value}
        </p>
        {icon ? (
          <p className="mt-0.5 text-xs font-medium text-[#525866] truncate">
            {label}
          </p>
        ) : null}
        {caption ? (
          <p className="mt-0.5 text-[11px] text-[#868C98] truncate">{caption}</p>
        ) : null}
      </div>
    </div>
  );
}
