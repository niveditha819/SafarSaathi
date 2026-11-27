import clsx from "clsx";
import { useId } from "react";
import type { SelectHTMLAttributes } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  helper?: string;
  error?: string;
}

export function Select({
  label,
  options,
  helper,
  error,
  className,
  id: propId,
  ...rest
}: SelectProps) {
  const autoId = useId();
  const id = propId ?? autoId;
  const helperId = `${id}-helper`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink-900">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={helper || error ? helperId : undefined}
        className={clsx(
          "h-11 w-full rounded-control border bg-surface px-3.5 text-[15px] text-ink-900 transition-colors",
          error ? "border-danger-600" : "border-line focus:border-brand-500",
          className,
        )}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {(error || helper) && (
        <p id={helperId} className={clsx("text-[13px]", error ? "text-danger-600" : "text-ink-500")}>
          {error ?? helper}
        </p>
      )}
    </div>
  );
}
