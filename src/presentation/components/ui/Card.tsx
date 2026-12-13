import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  elevated?: boolean;
  children: ReactNode;
}

export function Card({
  elevated = false,
  className = '',
  children,
  ...props
}: CardProps) {
  return (
    <div
      className={[
        'rounded-3xl border border-slate-200/90 p-4 shadow-[0_2px_12px_rgba(15,23,42,0.04)]',
        elevated ? 'bg-[#F8FAFC]' : 'bg-white',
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

export function HeroCard({
  className = '',
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={[
        'hero-gradient rounded-3xl p-5 text-white shadow-[0_12px_28px_rgba(14,111,85,0.22)]',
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
 * Excepción intencional de legibilidad Nivel 3 (design.md):
 * Tarjeta tipo recibo limpio (#F8FAFC / #0F172A) para lectura prolongada de
 * facturas, ítems extraídos o resúmenes de pedido.
 */
export function PaperCard({
  className = '',
  children,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={[
        'paper-card rounded-3xl border border-dashed border-slate-300 p-4 shadow-2xs',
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
