import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}

/**
 * Contenedor modal accesible:
 * - Móvil: Bottom Sheet deslizado desde abajo.
 * - Escritorio (md+): Modal centrado.
 * - Respeta scrim (bg-slate-900/45), tecla Esc y foco inicial en el primer control.
 */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
}: SheetProps) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    const timer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const firstFocusable = panel.querySelector<HTMLElement>(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([data-sheet-close]):not([disabled])',
      );
      firstFocusable?.focus();
    }, 0);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(timer);
    };
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/45 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="w-full md:max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl md:rounded-3xl bg-white border border-slate-200 p-5 shadow-2xl transition-executive text-[#0F172A]"
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h3 id={titleId} className="text-base font-semibold text-[#0F172A]">
              {title}
            </h3>
            {description ? (
              <p id={descId} className="mt-1 text-xs text-[#475569]">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            data-sheet-close="true"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex items-center justify-center min-h-11 min-w-11 md:min-h-9 md:min-w-9 rounded-2xl bg-slate-100 text-[#475569] hover:text-[#0F172A] hover:bg-slate-200 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="pt-4">{children}</div>
      </div>
    </div>
  );
}
