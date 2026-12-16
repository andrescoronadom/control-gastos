import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  Sparkles,
  XCircle,
} from 'lucide-react';

export type BadgeTone =
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'neutral'
  | 'lime';

export interface StatusBadgeProps {
  tone: BadgeTone;
  label: string;
  className?: string;
}

const TONE_STYLES: Record<BadgeTone, string> = {
  success: 'bg-[#ECFDF3] text-[#15803D] border-[#BBF7D0]',
  warning: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
  danger: 'bg-[#FEF2F2] text-[#DC2626] border-[#FECACA]',
  info: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  neutral: 'bg-[#F0F2F5] text-[#525866] border-[#E6E8EC]',
  lime: 'bg-[#C4F82A] text-[#111315] text-on-lime border-[#B5EA1E]',
};

const TONE_ICONS: Record<BadgeTone, typeof CheckCircle2> = {
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
  info: Info,
  neutral: Clock,
  lime: Sparkles,
};

/**
 * Insignia accesible para daltonismo:
 * siempre combina color semántico + ícono distintivo + texto explícito.
 */
export function StatusBadge({ tone, label, className = '' }: StatusBadgeProps) {
  const Icon = TONE_ICONS[tone];

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold leading-none',
        TONE_STYLES[tone],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
