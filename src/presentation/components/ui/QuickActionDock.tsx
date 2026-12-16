import type { ComponentType } from 'react';
import { Link } from 'react-router-dom';

export interface QuickActionItem {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  to?: string;
  onClick?: () => void;
  highlighted?: boolean;
}

export interface QuickActionDockProps {
  items: ReadonlyArray<QuickActionItem>;
  className?: string;
}

export function QuickActionDock({ items, className = '' }: QuickActionDockProps) {
  return (
    <div
      className={[
        'rounded-[20px] bg-[#222428] border border-white/10 p-2 grid grid-cols-4 gap-1',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {items.map((item) => {
        const Icon = item.icon;
        const circleClasses = item.highlighted
          ? 'bg-[#C4F82A] text-[#111315] text-on-lime shadow-[0_4px_12px_rgba(196,248,42,0.3)] group-hover:bg-[#B5EA1E]'
          : 'bg-[#2F3238] text-white group-hover:bg-[#3A3E46]';

        const inner = (
          <>
            <span
              className={[
                'h-10 w-10 rounded-full flex items-center justify-center transition-executive',
                circleClasses,
              ].join(' ')}
            >
              <Icon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="text-[11px] font-medium text-[#E6E8EC] truncate max-w-full">
              {item.label}
            </span>
          </>
        );

        const baseClasses =
          'group flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-2xl transition-executive cursor-pointer';

        if (item.to) {
          return (
            <Link key={item.id} to={item.to} className={baseClasses}>
              {inner}
            </Link>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={baseClasses}
          >
            {inner}
          </button>
        );
      })}
    </div>
  );
}
