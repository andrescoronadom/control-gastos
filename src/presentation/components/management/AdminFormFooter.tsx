import type { ReactNode } from 'react';
import { Button } from '../ui/Button';

export const ADMIN_SELECT_CLASS =
  'w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F4F5F7] border border-[#E6E8EC] px-3.5 text-sm text-[#111315] transition-executive focus:bg-white focus:outline-2 focus:outline-[#141517]';

export const ADMIN_CHECKBOX_CARD_CLASS =
  'flex items-center gap-2.5 rounded-2xl border border-[#E6E8EC] bg-[#F4F5F7] px-3.5 py-2.5 text-xs font-medium text-[#111315] cursor-pointer select-none';

export const ADMIN_ERROR_BANNER_CLASS =
  'flex items-start gap-2 rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-2.5 text-xs font-medium text-[#DC2626]';

export interface AdminFormFooterProps {
  onCancel: () => void;
  submitLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  leftActions?: ReactNode;
}

/**
 * Pie unificado para todos los formularios modales de administración rápida.
 */
export function AdminFormFooter({
  onCancel,
  submitLabel,
  cancelLabel = 'Cancelar',
  busy = false,
  leftActions,
}: AdminFormFooterProps) {
  return (
    <div className="pt-3 border-t border-[#E6E8EC] flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {leftActions ? leftActions : null}
      </div>

      <div className="flex items-center gap-2 ml-auto">
        <Button
          type="button"
          variant="secondary"
          size="md"
          disabled={busy}
          onClick={onCancel}
        >
          {cancelLabel}
        </Button>
        <Button type="submit" variant="primary" size="md" disabled={busy}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
