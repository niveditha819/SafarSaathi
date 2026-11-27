import clsx from "clsx";
import type { ReactNode } from "react";

export interface ChipProps {
  selected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  children: ReactNode;
  className?: string;
}

export function Chip({
  selected = false,
  onClick,
  disabled = false,
  children,
  className,
}: ChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={clsx(
        "inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        selected
          ? "border-brand-600 bg-brand-50 text-brand-700"
          : "border-line bg-surface text-ink-700 hover:bg-surface-alt",
        className,
      )}
    >
      {children}
    </button>
  );
}
