import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0E6F55] text-white hover:bg-[#0B5A45] font-semibold shadow-sm',
  secondary:
    'bg-white text-[#0F172A] border border-slate-300 hover:bg-slate-50 font-medium shadow-2xs',
  ghost:
    'bg-transparent text-[#475569] hover:text-[#0F172A] hover:bg-slate-200/60 font-medium',
  danger:
    'bg-[#DC2626] text-white hover:bg-red-700 font-semibold shadow-sm',
};

/**
 * Botón táctil conforme a Ley de Fitts:
 * - size="lg" (acciones clave): >= 48px en móvil y escritorio.
 * - size="md": >= 44px en móvil, >= 36px en escritorio.
 */
const SIZE_CLASSES: Record<ButtonSize, string> = {
  md: 'min-h-11 md:min-h-9 px-4 text-sm rounded-2xl',
  lg: 'min-h-12 px-5 text-base rounded-2xl',
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={[
        'inline-flex items-center justify-center gap-2 transition-executive cursor-pointer select-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E6F55]',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth ? 'w-full' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...props}
    >
      {children}
    </button>
  );
}
