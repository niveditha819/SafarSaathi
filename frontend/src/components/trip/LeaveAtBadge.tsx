import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { formatTimeParts, minutesUntil } from "@/lib/format";

export interface LeaveAtBadgeProps {
  leaveAt: string;
}

export function LeaveAtBadge({ leaveAt }: LeaveAtBadgeProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const { clock, meridiem } = formatTimeParts(leaveAt);
  const diff = minutesUntil(leaveAt, now);

  let countdownLabel: string;
  if (diff <= 0) {
    countdownLabel = "Leave now";
  } else {
    countdownLabel = `Leave in ${diff} min`;
  }

  return (
    <div className="flex flex-col items-start sm:items-end gap-1.5" aria-live="polite">
      <div className="flex items-baseline gap-1.5">
        <span className="text-[32px] leading-9 font-bold tabular-nums tracking-tight text-ink-900">
          {clock}
        </span>
        <span className="text-[13px] font-medium text-ink-500">{meridiem}</span>
      </div>
      <Badge variant={diff <= 10 ? "accent" : "brand"}>{countdownLabel}</Badge>
    </div>
  );
}
