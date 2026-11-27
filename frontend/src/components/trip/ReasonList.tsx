import { ChevronDown, ChevronUp } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { reasonText } from "@/lib/format";
import type { ReasonCode } from "@/lib/types";

export interface ReasonListProps {
  reasonCodes: ReasonCode[];
}

export function ReasonList({ reasonCodes }: ReasonListProps) {
  const [open, setOpen] = useState(false);

  return (
    <Card>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 text-left cursor-pointer"
      >
        <div>
          <h3 className="text-base font-semibold text-ink-900">How we decided</h3>
          <p className="text-[13px] text-ink-500">
            Deterministic scoring across time, fare, reliability, and weather.
          </p>
        </div>
        {open ? (
          <ChevronUp className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
        )}
      </button>
      {open && (
        <ul className="mt-4 space-y-2.5 border-t border-line pt-4">
          {reasonCodes.map((code) => (
            <li key={code} className="flex items-start gap-2.5 text-sm text-ink-700">
              <Badge variant={code === "OVER_BUDGET" ? "warning" : "brand"}>{code}</Badge>
              <span>{reasonText(code)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
