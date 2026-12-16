import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'dark' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#C4F82A] text-[#111315] text-on-lime hover:bg-[#B5EA1E] active:bg-[#A6DA15] font-semibold shadow-[0_2px_10px_rgba(196,248,42,0.28)]',
  dark:
    'bg-[#141517] text-white hover:bg-[#222428] active:bg-[#0D0E10] font-semibold shadow-sm',
  secondary:
    'bg-white text-[#111315] border border-[#E6E8EC] hover:bg-[#F4F5F7] font-semibold shadow-2xs',
  ghost:
    'bg-transparent text-[#525866] hover:text-[#111315] hover:bg-[#F0F2F5] font-medium',
  danger:
    'bg-[#EF4444] text-white hover:bg-[#DC2626] font-semibold shadow-sm',
};

/**
 * Botón táctil conforme a Ley de Fitts y UI Kit v3 (Carbon & Lime):
 * - size="lg": >= 48px
 * - size="md": >= 44px móvil / >= 40px escritorio
 * - size="sm": compacto 36px en pill
 * - size="icon": circular 40px
 */
const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'min-h-9 px-3.5 text-xs rounded-full',
  md: 'min-h-11 md:min-h-10 px-5 text-sm rounded-full',
  lg: 'min-h-12 px-6 text-sm sm:text-base rounded-full',
  icon: 'h-10 w-10 p-0 rounded-full',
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
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141517]',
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
