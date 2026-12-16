import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { X } from 'lucide-react';

export type FilterChipTone = 'obsidian' | 'lime';

export interface FilterChipProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  active?: boolean;
  tone?: FilterChipTone;
  dotColor?: string;
  removable?: boolean;
  children: ReactNode;
}

export function FilterChip({
  active = false,
  tone = 'obsidian',
  dotColor,
  removable = false,
  className = '',
  children,
  type = 'button',
  ...props
}: FilterChipProps) {
  const activeClasses =
    tone === 'lime'
      ? 'bg-[#C4F82A] border-[#C4F82A] text-[#111315] text-on-lime shadow-2xs'
      : 'bg-[#141517] border-[#141517] text-white shadow-2xs';

  return (
    <button
      type={type}
      className={[
        'inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-full border text-xs font-semibold transition-executive cursor-pointer shrink-0 select-none',
        active
          ? activeClasses
          : 'bg-white border-[#E6E8EC] text-[#525866] hover:bg-[#F4F5F7] hover:text-[#111315]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {dotColor ? (
        <span
          className="h-2 w-2 rounded-full shrink-0"
          style={{ backgroundColor: dotColor }}
          aria-hidden="true"
        />
      ) : null}
      <span>{children}</span>
      {active && removable ? (
        <X className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
      ) : null}
    </button>
  );
}
