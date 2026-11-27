import clsx from "clsx";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { useCallback, useState } from "react";
import type { ReactNode } from "react";
import { ToastContext } from "./useToast";
import type { ToastTone } from "./useToast";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, tone: ToastTone = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, tone }]);
      window.setTimeout(() => dismiss(id), 4000);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed top-4 right-4 left-4 md:top-auto md:bottom-6 md:left-auto md:right-6 z-50 flex flex-col gap-2 md:w-96"
      >
        {toasts.map((toast) => {
          const Icon =
            toast.tone === "error"
              ? AlertCircle
              : toast.tone === "info"
                ? Info
                : CheckCircle2;
          return (
            <div
              key={toast.id}
              role="status"
              className={clsx(
                "pointer-events-auto flex items-center gap-3 rounded-control border bg-surface px-4 py-3 shadow-pop text-sm font-medium text-ink-900",
                toast.tone === "error"
                  ? "border-danger-600/30"
                  : toast.tone === "info"
                    ? "border-info-600/30"
                    : "border-brand-200",
              )}
            >
              <Icon
                className={clsx(
                  "h-5 w-5 shrink-0",
                  toast.tone === "error"
                    ? "text-danger-600"
                    : toast.tone === "info"
                      ? "text-info-600"
                      : "text-success-600",
                )}
                aria-hidden="true"
              />
              <span className="flex-1">{toast.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(toast.id)}
                className="rounded p-1 text-ink-500 hover:bg-surface-alt hover:text-ink-900 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
