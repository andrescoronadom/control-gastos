import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: 'md' | 'lg' | 'xl';
  children: ReactNode;
}

const SHEET_SIZE_CLASSES: Record<NonNullable<SheetProps['size']>, string> = {
  md: 'md:max-w-lg',
  lg: 'md:max-w-2xl',
  xl: 'md:max-w-3xl',
};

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
  size = 'md',
  children,
}: SheetProps) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    const timer = window.setTimeout(() => {
      panelRef.current?.focus({ preventScroll: true });
    }, 0);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(timer);
    };
  }, [open]);

  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-slate-900/45 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onCloseRef.current();
        }
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={[
          'w-full max-h-[96dvh] overflow-y-auto rounded-t-3xl md:rounded-3xl bg-white border border-slate-200 p-4 shadow-2xl transition-executive text-[#0F172A] focus:outline-none',
          SHEET_SIZE_CLASSES[size],
        ].join(' ')}
      >
        <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-slate-200">
          <div>
            <h3 id={titleId} className="text-base font-semibold text-[#0F172A]">
              {title}
            </h3>
            {description ? (
              <p id={descId} className="mt-0.5 text-xs text-[#475569]">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            data-sheet-close="true"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex items-center justify-center min-h-10 min-w-10 md:min-h-8 md:min-w-8 rounded-2xl bg-slate-100 text-[#475569] hover:text-[#0F172A] hover:bg-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="pt-3">{children}</div>
      </div>
    </div>
  );
}
