import type { ComponentType, ReactNode } from 'react';
import { Plus } from 'lucide-react';

export type PastelTone =
  | 'mint'
  | 'peach'
  | 'blush'
  | 'aqua'
  | 'butter'
  | 'lavender'
  | 'sand'
  | 'neutral';

export const PASTEL_TONES_CYCLE: ReadonlyArray<Exclude<PastelTone, 'neutral'>> = [
  'mint',
  'peach',
  'blush',
  'aqua',
  'butter',
  'lavender',
  'sand',
];

export function pickPastelTone(index: number): PastelTone {
  return PASTEL_TONES_CYCLE[Math.abs(index) % PASTEL_TONES_CYCLE.length];
}

export function pocketKindToPastelTone(kind: string, index = 0): PastelTone {
  switch (kind) {
    case 'personal':
      return 'mint';
    case 'business':
      return 'lavender';
    case 'savings':
      return 'butter';
    case 'other':
      return index % 2 === 0 ? 'aqua' : 'peach';
    default:
      return pickPastelTone(index);
  }
}

export interface PastelTileProps {
  tone: PastelTone;
  title: string;
  subtitle?: string;
  amountText?: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  selected?: boolean;
  onClick?: () => void;
  action?: ReactNode;
  badge?: ReactNode;
  footer?: ReactNode;
  className?: string;
  ariaLabel?: string;
}

export function PastelTile({
  tone,
  title,
  subtitle,
  amountText,
  icon: Icon,
  selected = false,
  onClick,
  action,
  badge,
  footer,
  className = '',
  ariaLabel,
}: PastelTileProps) {
  const containerClasses = [
    `pastel-${tone}`,
    'w-full h-full rounded-[22px] p-3.5 text-left transition-executive relative flex flex-col justify-between gap-2.5 min-h-[118px]',
    selected
      ? 'ring-2 ring-[#141517] ring-offset-2 ring-offset-[#F7F8FA]'
      : 'hover:brightness-[0.98]',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const innerContent = (
    <>
      <div className="flex items-start justify-between gap-2 w-full">
        <span className="h-10 w-10 rounded-full bg-white text-[#111315] pastel-tile-badge flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(17,19,21,0.06)]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        {action ? (
          <div className="shrink-0">{action}</div>
        ) : badge ? (
          <div className="shrink-0">{badge}</div>
        ) : null}
      </div>

      <div className="min-w-0 w-full space-y-0.5">
        <p className="text-xs font-semibold text-[#111315] pastel-tile-text truncate">
          {title}
        </p>
        {amountText !== undefined ? (
          <p className="text-sm font-bold font-mono-tabular text-[#111315] pastel-tile-text truncate">
            {amountText}
          </p>
        ) : null}
        {subtitle ? (
          <p className="text-[11px] font-medium text-[#111315]/70 pastel-tile-subtext truncate">
            {subtitle}
          </p>
        ) : null}
      </div>
    </>
  );

  // When a footer action (e.g. a button) is provided alongside card click,
  // avoid nesting interactive <button> elements.
  if (onClick && footer) {
    return (
      <div className={containerClasses}>
        <button
          type="button"
          onClick={onClick}
          aria-pressed={selected}
          aria-label={ariaLabel ?? title}
          className="w-full flex-1 flex flex-col justify-between gap-2.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141517] rounded-xl"
        >
          {innerContent}
        </button>
        <div className="w-full pt-1.5 border-t border-[#111315]/10">
          {footer}
        </div>
      </div>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        aria-label={ariaLabel}
        className={[containerClasses, 'cursor-pointer'].join(' ')}
      >
        {innerContent}
      </button>
    );
  }

  return (
    <div className={containerClasses}>
      {innerContent}
      {footer ? (
        <div className="w-full pt-1.5 border-t border-[#111315]/10">
          {footer}
        </div>
      ) : null}
    </div>
  );
}

export interface PastelAddTileProps {
  label: string;
  onClick: () => void;
  className?: string;
}

export function PastelAddTile({
  label,
  onClick,
  className = '',
}: PastelAddTileProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'w-full h-full pastel-neutral rounded-[22px] p-3.5 min-h-[118px] flex flex-col items-center justify-center gap-2 text-[#111315] pastel-tile-text transition-executive hover:brightness-95 cursor-pointer',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span className="h-11 w-11 rounded-full bg-white text-[#111315] pastel-tile-badge flex items-center justify-center shadow-[0_2px_8px_rgba(17,19,21,0.06)]">
        <Plus className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="text-xs font-semibold">{label}</span>
    </button>
  );
}
