import { TabBar } from './TabBar';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  label: string;
  hideLabel?: boolean;
  value: T;
  options: ReadonlyArray<SegmentedOption<T>>;
  onChange: (value: T) => void;
  /** @deprecated Todos los controles de pestañas comparten ahora el estilo unificado TabBar. */
  tone?: 'lime' | 'obsidian';
}

export function SegmentedControl<T extends string>({
  label,
  hideLabel = false,
  value,
  options,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <TabBar
      label={label}
      hideLabel={hideLabel}
      value={value}
      options={options}
      onChange={onChange}
      roleMode="radio"
    />
  );
}
