import { Clock, IndianRupee, MapPin, Sparkles, TrendingDown, Volume2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { formatInr, formatMinutes, formatTime, modeLabel } from "@/lib/format";
import { speakBrowserFallback } from "@/lib/voice";
import type { Trip } from "@/lib/types";
import { LeaveAtBadge } from "./LeaveAtBadge";
import { ModeIcon } from "./ModeIcon";
import { WeatherChip } from "./WeatherChip";

export interface TripCardProps {
  trip: Trip;
  onLeavingNow?: () => void;
  leavingPending?: boolean;
  onPlayVoice?: (text: string) => void;
}

export function TripCard({
  trip,
  onLeavingNow,
  leavingPending = false,
  onPlayVoice,
}: TripCardProps) {
  const handlePlay = () => {
    if (onPlayVoice) {
      onPlayVoice(trip.explanation);
      return;
    }
    speakBrowserFallback(trip.explanation);
  };

  const surgingAlt =
    trip.options.find((o) => !o.excludedReason && o.surge && o.costInr > trip.best.costInr) ??
    trip.options.find((o) => o.mode === "CAB" && o.surge && o.costInr > trip.best.costInr) ??
    trip.options.find((o) => o.surge && o.costInr > trip.best.costInr);
  const savedAmount = surgingAlt ? surgingAlt.costInr - trip.best.costInr : 0;

  return (
    <Card className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-ink-500 tabular-nums">
            {formatTime(trip.event.start)}
          </p>
          <h2 className="truncate text-lg font-semibold text-ink-900" title={trip.event.title}>
            {trip.event.title}
          </h2>
        </div>
        <div
          className="inline-flex items-center gap-1.5 text-sm text-ink-700 max-w-full"
          title={trip.event.location}
        >
          <MapPin className="h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
          <span className="truncate">{trip.event.location}</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <ModeIcon mode={trip.best.mode} size="lg" />
          <div>
            <p className="text-[13px] font-medium text-ink-500">Recommended mode</p>
            <p className="text-xl font-semibold text-ink-900">
              Take the <span className="text-brand-700">{modeLabel(trip.best.mode)}</span>
            </p>
          </div>
        </div>
        <LeaveAtBadge leaveAt={trip.leaveAt} />
      </div>

      <div className="flex items-start justify-between gap-3 rounded-control border border-brand-200 bg-brand-50 p-3.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
          <p aria-live="polite" className="text-[15px] leading-6 text-ink-900">
            {trip.explanation}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handlePlay}
          aria-label="Play explanation voice"
          className="shrink-0"
        >
          <Volume2 className="h-4 w-4" aria-hidden="true" />
          <span>Play</span>
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-alt px-3 py-1 text-[13px] font-medium text-ink-700">
          <Clock className="h-4 w-4 text-ink-500" aria-hidden="true" />
          <span className="tabular-nums">{formatMinutes(trip.best.etaMin)}</span>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-alt px-3 py-1 text-[13px] font-medium text-ink-700">
          <IndianRupee className="h-4 w-4 text-ink-500" aria-hidden="true" />
          <span className="tabular-nums">{formatInr(trip.best.costInr)}</span>
        </span>
        <WeatherChip rainProb={trip.weather.rainProb} precipMmH={trip.weather.precipMmH} />
        {savedAmount > 0 && (
          <Badge variant="success">
            <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="tabular-nums">Saved {formatInr(savedAmount)} vs surge</span>
          </Badge>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Button variant="primary" onClick={onLeavingNow} loading={leavingPending}>
          I&apos;m leaving now
        </Button>
        <Link
          to="/compare"
          className="inline-flex h-11 items-center justify-center rounded-control border border-line bg-surface px-4 text-[15px] font-medium text-ink-900 transition-colors hover:bg-surface-alt"
        >
          See all options
        </Link>
      </div>
    </Card>
  );
}
