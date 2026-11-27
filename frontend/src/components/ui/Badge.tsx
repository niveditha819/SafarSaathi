import clsx from "clsx";
import type { ReactNode } from "react";

export type BadgeVariant = "neutral" | "brand" | "success" | "warning" | "danger" | "accent";

export interface BadgeProps {
  variant?: BadgeVariant;
  className?: string;
  children: ReactNode;
}

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  neutral: "bg-surface-alt text-ink-700 border-line",
  brand: "bg-brand-50 text-brand-700 border-brand-200",
  success: "bg-brand-50 text-success-600 border-brand-200",
  warning: "bg-accent-100 text-warning-600 border-accent-500/30",
  danger: "bg-surface-alt text-danger-600 border-danger-600/30",
  accent: "bg-accent-100 text-accent-600 border-accent-500/30",
};

export function Badge({ variant = "neutral", className, children }: BadgeProps) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5",
        BADGE_CLASSES[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
