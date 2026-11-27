import clsx from "clsx";
import { X } from "lucide-react";
import { useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useOverlayBehavior } from "./useOverlayBehavior";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: "bottom" | "right";
  children: ReactNode;
}

export function Sheet({ open, onClose, title, side = "bottom", children }: SheetProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  useOverlayBehavior(open, onClose, panelRef);

  if (!open) return null;

  return createPortal(
    <div
      className={clsx(
        "fixed inset-0 z-50 flex bg-ink-900/50 backdrop-blur-xs",
        side === "bottom" ? "items-end justify-center" : "items-stretch justify-end",
      )}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={clsx(
          "bg-surface shadow-pop overflow-y-auto transition-transform duration-200",
          side === "bottom"
            ? "w-full max-w-xl rounded-t-card max-h-[90vh]"
            : "w-72 max-w-[85vw] h-full",
        )}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-line sticky top-0 bg-surface z-10">
          <h2 className="text-lg font-semibold text-ink-900">{title}</h2>
          <button
            type="button"
            aria-label="Close panel"
            onClick={onClose}
            className="rounded-control p-2 text-ink-500 hover:bg-surface-alt hover:text-ink-900 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
