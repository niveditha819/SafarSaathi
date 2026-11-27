import clsx from "clsx";
import { Badge } from "@/components/ui/Badge";
import { formatInr, formatMinutes, modeLabel, priceSourceLabel } from "@/lib/format";
import type { TravelOption } from "@/lib/types";
import { ModeIcon } from "./ModeIcon";

export interface OptionRowProps {
  option: TravelOption;
  isBest?: boolean;
}

export function OptionRow({ option, isBest = false }: OptionRowProps) {
  const isExcluded = Boolean(option.excludedReason);
  const scoreFillPct =
    option.score !== null ? Math.max(8, Math.min(100, Math.round((1 - option.score) * 100))) : 0;

  return (
    <div
      className={clsx(
        "flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-control border px-4 py-3.5 transition-colors",
        isBest
          ? "border-brand-200 border-l-2 border-l-brand-600 bg-brand-50"
          : "border-line bg-surface",
        isExcluded && "opacity-55",
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        <ModeIcon mode={option.mode} size="md" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-semibold text-ink-900">{modeLabel(option.mode)}</span>
            {isBest && <Badge variant="brand">Best</Badge>}
            {option.surge && <Badge variant="warning">Surge</Badge>}
            <Badge variant="neutral">{priceSourceLabel(option.priceSource)}</Badge>
          </div>
          {option.excludedReason ? (
            <p className="mt-0.5 text-[13px] font-medium text-ink-500">{option.excludedReason}</p>
          ) : (
            <p className="mt-0.5 text-[13px] text-ink-500">
              {option.walkMin > 0 ? `${formatMinutes(option.walkMin)} walk` : "Doorstep pickup"} ·{" "}
              {Math.round(option.reliability * 100)}% on-time
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-5 pl-13 sm:pl-0">
        <div className="text-right">
          <div className="text-[15px] font-semibold tabular-nums text-ink-900">
            {formatMinutes(option.etaMin)}
          </div>
          <div className="text-[12px] text-ink-500">ETA</div>
        </div>

        <div className="text-right min-w-[60px]">
          <div className="text-[15px] font-semibold tabular-nums text-ink-900">
            {formatInr(option.costInr)}
          </div>
          <div className="text-[12px] text-ink-500">Fare</div>
        </div>

        <div className="hidden sm:block w-20" aria-label="Option score">
          {option.score !== null ? (
            <div className="space-y-1">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-brand-600"
                  style={{ width: `${scoreFillPct}%` }}
                />
              </div>
              <div className="text-right text-[11px] font-medium tabular-nums text-ink-500">
                {option.score.toFixed(2)}
              </div>
            </div>
          ) : (
            <div className="text-right text-xs text-ink-500">—</div>
          )}
        </div>
      </div>
    </div>
  );
}
