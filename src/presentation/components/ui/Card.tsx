import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  interactive?: boolean;
  children: ReactNode;
}

export function Card({
  elevated = false,
  interactive = false,
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={[
        'rounded-[26px] border border-[#E6E8EC]/75 p-4 sm:p-5 shadow-[0_2px_14px_rgba(17,19,21,0.04)] text-[#111315]',
        elevated ? 'bg-[#F4F5F7]' : 'bg-white',
        interactive ? 'transition-executive hover:border-[#D0D4DC]' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}

export interface HeroCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: 'carbon' | 'dual';
  banner?: ReactNode;
  children: ReactNode;
}

export function HeroCard({
  variant = 'carbon',
  banner,
  className = '',
  children,
  ...props
}: HeroCardProps) {
  if (variant === 'dual') {
    return (
      <div
        className={[
          'hero-dual rounded-[28px] overflow-hidden shadow-[var(--shadow-hero)] relative',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      >
        {banner ? (
          <div className="bg-[#C4F82A] text-[#111315] text-on-lime px-5 py-3">
            {banner}
          </div>
        ) : null}
        <div className="p-5">{children}</div>
      </div>
    );
  }

  return (
    <div
      className={[
        'hero-carbon rounded-[28px] p-5 text-white shadow-[var(--shadow-hero)] relative overflow-hidden',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}

/**
 * Excepción intencional de legibilidad Nivel 3:
 * Tarjeta tipo recibo limpio para lectura prolongada de facturas, ítems o resúmenes.
 */
export function PaperCard({
  className = '',
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={[
        'paper-card rounded-3xl border border-dashed border-[#D0D4DC] p-4 shadow-2xs',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </div>
  );
}
