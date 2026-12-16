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
 * - Respeta scrim (bg-[#111315]/55), tecla Esc y foco inicial en el primer control.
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
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#111315]/55 backdrop-blur-[2px]"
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
          'w-full max-h-[96dvh] overflow-y-auto rounded-t-[28px] md:rounded-[28px] bg-white border border-[#E6E8EC] p-4 shadow-[var(--shadow-floating)] transition-executive text-[#111315] focus:outline-none',
          SHEET_SIZE_CLASSES[size],
        ].join(' ')}
      >
        <div
          className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#D0D4DC] md:hidden"
          aria-hidden="true"
        />
        <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[#E6E8EC]">
          <div>
            <h3
              id={titleId}
              className="text-base font-display font-semibold text-[#111315]"
            >
              {title}
            </h3>
            {description ? (
              <p id={descId} className="mt-0.5 text-xs text-[#525866]">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            data-sheet-close="true"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex items-center justify-center min-h-10 min-w-10 md:min-h-8 md:min-w-8 rounded-full bg-[#F4F5F7] text-[#525866] hover:text-[#111315] hover:bg-[#E6E8EC] cursor-pointer transition-executive"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="pt-3">{children}</div>
      </div>
    </div>
  );
}
