import clsx from "clsx";
import type { HTMLAttributes, ReactNode } from "react";

export interface CardProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  padding?: "default" | "none";
}

export function Card({
  children,
  header,
  footer,
  padding = "default",
  className,
  ...rest
}: CardProps) {
  return (
    <section
      className={clsx(
        "bg-surface rounded-card border border-line shadow-card",
        padding === "default" && "p-5 sm:p-6",
        className,
      )}
      {...rest}
    >
      {header && <div className="mb-4 flex items-center justify-between gap-4">{header}</div>}
      {children}
      {footer && <div className="mt-4 pt-4 border-t border-line">{footer}</div>}
    </section>
  );
}
