import { useId } from 'react';

export interface TabOption<T extends string> {
  value: T;
  label: string;
}

export interface TabBarProps<T extends string> {
  label: string;
  hideLabel?: boolean;
  value: T;
  options: ReadonlyArray<TabOption<T>>;
  onChange: (value: T) => void;
  roleMode?: 'tabs' | 'radio';
  className?: string;
}

/**
 * Componente único de pestañas con indicador inferior Carbon (#141517) y texto limpio,
 * sin relleno de píldora ni estilo de botón, consistente en todas las pantallas.
 */
export function TabBar<T extends string>({
  label,
  hideLabel = false,
  value,
  options,
  onChange,
  roleMode = 'tabs',
  className = '',
}: TabBarProps<T>) {
  const labelId = useId();
  const isRadio = roleMode === 'radio';

  return (
    <div className={['space-y-1', className].filter(Boolean).join(' ')}>
      {!hideLabel ? (
        <span id={labelId} className="block text-xs font-medium text-[#525866]">
          {label}
        </span>
      ) : null}

      <div
        role={isRadio ? 'radiogroup' : 'tablist'}
        aria-label={hideLabel ? label : undefined}
        aria-labelledby={hideLabel ? undefined : labelId}
        className="grid border-b border-[#E6E8EC]"
        style={{
          gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
        }}
      >
        {options.map((opt) => {
          const selected = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              role={isRadio ? 'radio' : 'tab'}
              aria-checked={isRadio ? selected : undefined}
              aria-selected={!isRadio ? selected : undefined}
              onClick={() => onChange(opt.value)}
              className={[
                'relative min-h-11 px-2 py-2 text-center text-xs sm:text-sm leading-tight transition-executive cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141517]',
                selected
                  ? 'font-semibold text-[#111315]'
                  : 'font-medium text-[#868C98] hover:text-[#111315]',
              ].join(' ')}
            >
              <span className="block">{opt.label}</span>
              {selected ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2.5px] rounded-full bg-[#141517]"
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
