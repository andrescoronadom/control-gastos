import { useId } from 'react';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  value: T;
  options: ReadonlyArray<SegmentedOption<T>>;
  onChange: (value: T) => void;
  tone?: 'lime' | 'obsidian';
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  tone = 'obsidian',
}: SegmentedControlProps<T>) {
  const labelId = useId();

  const activeClass =
    tone === 'obsidian'
      ? 'bg-[#141517] text-white font-semibold shadow-xs'
      : 'bg-[#C4F82A] text-[#111315] text-on-lime font-semibold shadow-xs';

  return (
    <div className="space-y-1.5">
      <span id={labelId} className="block text-xs font-medium text-[#525866]">
        {label}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        className="grid gap-1 rounded-full bg-[#F0F2F5] p-1 border border-[#E6E8EC]/80"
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
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(opt.value)}
              className={[
                'min-h-10 md:min-h-9 px-3 rounded-full text-xs sm:text-sm font-medium transition-executive cursor-pointer',
                selected
                  ? activeClass
                  : 'text-[#525866] hover:text-[#111315]',
              ].join(' ')}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
