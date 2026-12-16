import type { ComponentType, ReactNode } from 'react';
import type { PastelTone } from './PastelTile';

export type IconBadgeVariant =
  | 'circle-white'
  | 'soft-square'
  | 'lime-circle'
  | 'dark-circle'
  | 'pastel-square';

export type IconBadgeSize = 'sm' | 'md' | 'lg';

export interface IconBadgeProps {
  variant?: IconBadgeVariant;
  size?: IconBadgeSize;
  pastelTone?: PastelTone;
  icon?: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  children?: ReactNode;
  className?: string;
}

const SIZE_MAP: Record<IconBadgeSize, { box: string; icon: string }> = {
  sm: { box: 'h-8 w-8', icon: 'h-4 w-4' },
  md: { box: 'h-10 w-10', icon: 'h-5 w-5' },
  lg: { box: 'h-12 w-12', icon: 'h-6 w-6' },
};

const VARIANT_MAP: Record<IconBadgeVariant, string> = {
  'circle-white':
    'rounded-full bg-white text-[#111315] pastel-tile-badge shadow-[0_2px_8px_rgba(17,19,21,0.06)]',
  'soft-square': 'rounded-2xl bg-[#F4F5F7] text-[#111315]',
  'lime-circle': 'rounded-full bg-[#C4F82A] text-[#111315] text-on-lime',
  'dark-circle': 'rounded-full bg-[#141517] text-[#C4F82A]',
  'pastel-square': 'rounded-2xl text-[#111315]',
};

export function IconBadge({
  variant = 'soft-square',
  size = 'md',
  pastelTone,
  icon: Icon,
  children,
  className = '',
}: IconBadgeProps) {
  const s = SIZE_MAP[size];
  const pastelClass =
    variant === 'pastel-square' && pastelTone ? `pastel-${pastelTone}` : '';

  return (
    <span
      className={[
        'inline-flex items-center justify-center shrink-0',
        s.box,
        VARIANT_MAP[variant],
        pastelClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {Icon ? <Icon className={s.icon} aria-hidden="true" /> : children}
    </span>
  );
}
