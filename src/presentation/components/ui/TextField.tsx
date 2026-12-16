import { useId, type InputHTMLAttributes } from 'react';
import { AlertCircle } from 'lucide-react';

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  id?: string;
  label: string;
  helpText?: string;
  error?: string;
}

export function TextField({
  id,
  label,
  helpText,
  error,
  className = '',
  ...props
}: TextFieldProps) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  const helpId = `${fieldId}-help`;
  const errorId = `${fieldId}-error`;

  const describedBy = [helpText ? helpId : '', error ? errorId : '']
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={fieldId}
        className="block text-xs font-medium text-[#525866]"
      >
        {label}
      </label>
      <input
        id={fieldId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
        className={[
          'w-full min-h-11 md:min-h-10 rounded-2xl bg-[#F4F5F7] px-3.5 text-sm text-[#111315] placeholder:text-[#868C98]',
          'border transition-executive focus:bg-white focus:outline-2 focus:outline-[#141517]',
          error ? 'border-[#EF4444]' : 'border-[#E6E8EC]',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        {...props}
      />
      {helpText ? (
        <p id={helpId} className="text-xs text-[#868C98]">
          {helpText}
        </p>
      ) : null}
      {error ? (
        <p
          id={errorId}
          role="alert"
          className="inline-flex items-center gap-1.5 text-xs text-[#EF4444] font-medium"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
