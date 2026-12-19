import { useEffect, useRef, type KeyboardEvent } from 'react';
import { Camera, FileText, Mic, PenLine, Plus, X } from 'lucide-react';
import { Link } from 'react-router-dom';

export interface FabMenuOption {
  to: string;
  label: string;
  icon: typeof Plus;
  iconClass: string;
}

export interface FabMenuProps {
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  queryString?: string;
}

/**
 * Menú de botón flotante (FAB Menu) basado en las especificaciones de
 * Material 3 Expressive (https://m3.material.io/components/fab-menu/guidelines):
 * - Botón flotante único (56×56px) que se transforma en botón de cierre (X) al expandirse.
 * - Lista vertical de píldoras grandes con ícono + etiqueta alineadas al borde final (derecha).
 * - Scrim translúcido detrás del menú para enfocar la atención y cerrar al tocar fuera.
 * - Accesibilidad completa: focus inicial en el botón de cierre, navegación con
 *   ArrowUp/ArrowDown, cierre con Escape y atributos ARIA role="menu" / menuitem.
 */
export function FabMenu({
  open,
  onToggle,
  onClose,
  queryString = '',
}: FabMenuProps) {
  const toggleButtonRef = useRef<HTMLButtonElement | null>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const wasOpenRef = useRef(false);

  const options: FabMenuOption[] = [
    {
      to: `/asistente${queryString}`,
      label: 'Por voz o escribiendo',
      icon: Mic,
      iconClass: 'pastel-lavender text-[#111315] pastel-tile-badge',
    },
    {
      to: `/escanear${queryString}`,
      label: 'Foto del ticket',
      icon: Camera,
      iconClass: 'pastel-aqua text-[#111315] pastel-tile-badge',
    },
    {
      to: `/importar-pdf${queryString}`,
      label: 'Factura o resumen PDF',
      icon: FileText,
      iconClass: 'pastel-butter text-[#111315] pastel-tile-badge',
    },
    {
      to: `/gastos/nuevo${queryString}`,
      label: 'A mano',
      icon: PenLine,
      iconClass: 'bg-[#C4F82A] text-[#111315] text-on-lime',
    },
  ];

  useEffect(() => {
    if (open) {
      // M3: al abrir el FAB menu, el foco inicial permanece en el botón de cierre
      toggleButtonRef.current?.focus();
    } else if (wasOpenRef.current) {
      toggleButtonRef.current?.focus();
    }
    wasOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [open, onClose]);

  const handleContainerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return;
    const items = itemRefs.current.filter(
      (el): el is HTMLAnchorElement => el !== null,
    );
    if (items.length === 0) return;

    const currentIndex = items.findIndex((el) => el === document.activeElement);

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIndex =
        currentIndex === -1 ? 0 : (currentIndex + 1) % items.length;
      items[nextIndex]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevIndex =
        currentIndex === -1
          ? items.length - 1
          : (currentIndex - 1 + items.length) % items.length;
      items[prevIndex]?.focus();
    }
  };

  return (
    <>
      {/* Scrim de fondo */}
      {open ? (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-[#111315]/28 backdrop-blur-[2px] transition-opacity duration-200"
        />
      ) : null}

      {/* Contenedor flotante anclado esquina inferior derecha */}
      <div
        onKeyDown={handleContainerKeyDown}
        className="fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:right-6 md:bottom-6 z-50 flex flex-col items-end gap-3"
      >
        {/* Opciones desplegadas (M3 Expressive menu items) */}
        {open ? (
          <div
            id="fab-menu-items"
            role="menu"
            aria-label="Opciones para agregar movimiento"
            className="flex flex-col items-end gap-2.5"
          >
            {options.map((opt, index) => {
              const Icon = opt.icon;
              // Escalonado inverso: el ítem más cercano al FAB aparece primero
              const delayMs = (options.length - 1 - index) * 30;
              return (
                <Link
                  key={opt.to}
                  ref={(el) => {
                    itemRefs.current[index] = el;
                  }}
                  to={opt.to}
                  role="menuitem"
                  onClick={onClose}
                  style={{ transitionDelay: `${delayMs}ms` }}
                  className="group flex items-center gap-3 min-h-13 rounded-full bg-white border border-[#E6E8EC] pl-4 pr-5 py-2 shadow-[0_8px_24px_rgba(17,19,21,0.14)] hover:bg-[#F4F5F7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141517] transition-all duration-200 motion-reduce:transition-none"
                >
                  <span
                    className={[
                      'h-9 w-9 rounded-full flex items-center justify-center shrink-0',
                      opt.iconClass,
                    ].join(' ')}
                  >
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-[#111315] whitespace-nowrap">
                    {opt.label}
                  </span>
                </Link>
              );
            })}
          </div>
        ) : null}

        {/* FAB principal / Botón de cierre */}
        <button
          ref={toggleButtonRef}
          type="button"
          onClick={onToggle}
          aria-label={open ? 'Cerrar menú agregar' : 'Agregar movimiento'}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? 'fab-menu-items' : undefined}
          className={[
            'h-14 w-14 flex items-center justify-center shadow-[0_8px_24px_rgba(17,19,21,0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C4F82A] transition-all duration-200 motion-reduce:transition-none cursor-pointer',
            open
              ? 'rounded-full bg-[#141517] text-white hover:bg-[#23252A] rotate-0'
              : 'rounded-[18px] bg-[#141517] text-[#C4F82A] hover:bg-[#23252A] active:scale-95',
          ].join(' ')}
        >
          {open ? (
            <X className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
          ) : (
            <Plus className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
          )}
        </button>
      </div>
    </>
  );
}
