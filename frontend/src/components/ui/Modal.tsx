import { X } from "lucide-react";
import { useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useOverlayBehavior } from "./useOverlayBehavior";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  accentBar?: boolean;
  children: ReactNode;
}

export function Modal({ open, onClose, title, accentBar = false, children }: ModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  useOverlayBehavior(open, onClose, panelRef);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-ink-900/50 backdrop-blur-xs sm:p-4"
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
        className="w-full h-full sm:h-auto sm:max-w-md bg-surface sm:rounded-card shadow-pop overflow-hidden flex flex-col transition-transform duration-200"
      >
        {accentBar && <div className="h-1.5 w-full bg-accent-500" aria-hidden="true" />}
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b border-line">
          <h2 className="text-xl font-semibold text-ink-900">{title}</h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-control p-2 text-ink-500 hover:bg-surface-alt hover:text-ink-900 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
