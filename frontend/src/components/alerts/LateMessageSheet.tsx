import { AlertTriangle } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import type { LateMessage } from "@/lib/types";

export interface LateMessageSheetProps {
  open: boolean;
  onClose: () => void;
  message: LateMessage | null;
  onApprove: (msgId: string, editedBody?: string) => Promise<void> | void;
  onSaveEdit?: (msgId: string, body: string) => Promise<void> | void;
  onCancel: (msgId: string) => Promise<void> | void;
  isSubmitting?: boolean;
  errorText?: string | null;
}

export function LateMessageSheet({
  open,
  onClose,
  message,
  onApprove,
  onSaveEdit,
  onCancel,
  isSubmitting = false,
  errorText = null,
}: LateMessageSheetProps) {
  const [body, setBody] = useState(message?.body ?? "");
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (message) {
      setBody(message.body);
      setEditing(false);
    }
  }, [message]);

  if (!message) return null;

  const isDirty = body !== message.body;

  return (
    <Sheet open={open} onClose={onClose} title="Running late message" side="bottom">
      <div className="space-y-4">
        <div className="flex items-center gap-2.5 rounded-control border border-accent-500/30 bg-accent-100 px-3.5 py-2.5 text-sm font-medium text-warning-600">
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="tabular-nums">
            You&apos;re about {message.minutesLate} min late
          </span>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between gap-2 rounded-control border border-line bg-surface-alt px-3.5 py-2">
            <span className="text-ink-500">To</span>
            <span className="font-medium text-ink-900 truncate">{message.to}</span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-control border border-line bg-surface-alt px-3.5 py-2">
            <span className="text-ink-500">Subject</span>
            <span className="font-medium text-ink-900 truncate">{message.subject}</span>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="late-message-body" className="text-sm font-medium text-ink-900">
              Message draft
            </label>
            <Button
              variant="ghost"
              size="sm"
              onClick={async () => {
                if (editing && isDirty && onSaveEdit) {
                  await onSaveEdit(message.msgId, body);
                }
                setEditing((prev) => !prev);
              }}
              disabled={isSubmitting}
            >
              {editing ? (isDirty ? "Save edit" : "Done") : "Edit"}
            </Button>
          </div>
          <textarea
            id="late-message-body"
            rows={4}
            value={body}
            readOnly={!editing}
            onChange={(e) => setBody(e.target.value)}
            className="w-full rounded-control border border-line bg-surface p-3 text-[15px] leading-6 text-ink-900 read-only:bg-surface-alt focus:border-brand-500"
          />
        </div>

        {errorText && (
          <p role="alert" className="text-sm font-medium text-danger-600">
            {errorText}
          </p>
        )}

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <Button
            variant="primary"
            size="lg"
            className="flex-1"
            loading={isSubmitting}
            disabled={isSubmitting}
            onClick={() => onApprove(message.msgId, isDirty ? body : undefined)}
          >
            Approve &amp; send
          </Button>
          <Button
            variant="ghost"
            size="lg"
            disabled={isSubmitting}
            onClick={() => onCancel(message.msgId)}
          >
            Cancel
          </Button>
        </div>

        <p className="text-center text-xs text-ink-500">
          Nothing is sent until you approve.
        </p>
      </div>
    </Sheet>
  );
}
