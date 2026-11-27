import clsx from "clsx";
import { useId } from "react";
import type { InputHTMLAttributes } from "react";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helper?: string;
  error?: string;
}

export function Input({ label, helper, error, className, id: propId, ...rest }: InputProps) {
  const autoId = useId();
  const id = propId ?? autoId;
  const helperId = `${id}-helper`;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-ink-900">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={helper || error ? helperId : undefined}
        className={clsx(
          "h-11 w-full rounded-control border bg-surface px-3.5 text-[15px] text-ink-900 placeholder:text-ink-500 transition-colors",
          error ? "border-danger-600" : "border-line focus:border-brand-500",
          className,
        )}
        {...rest}
      />
      {(error || helper) && (
        <p id={helperId} className={clsx("text-[13px]", error ? "text-danger-600" : "text-ink-500")}>
          {error ?? helper}
        </p>
      )}
    </div>
  );
}
