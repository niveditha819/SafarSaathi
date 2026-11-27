import { ArrowLeftRight, ExternalLink, Upload } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { ModeIcon } from "@/components/trip/ModeIcon";
import { OptionRow } from "@/components/trip/OptionRow";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/useToast";
import { useAppQuotes, useNextTrip, useUploadScreenshot } from "@/hooks/useSafarApi";
import { ApiError } from "@/lib/api";
import { formatInr, formatMinutes, priceSourceLabel } from "@/lib/format";

type CompareFilter = "ALL" | "CHEAPEST" | "FASTEST";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export default function Compare() {
  const { showToast } = useToast();
  const tripQuery = useNextTrip();
  const appQuotesQuery = useAppQuotes();
  const uploadMutation = useUploadScreenshot();
  const [filter, setFilter] = useState<CompareFilter>("ALL");

  useEffect(() => {
    document.title = "Compare · SafarSaathi";
  }, []);

  const trip = tripQuery.data;

  const options = useMemo(() => {
    if (!trip) return [];
    const list = [...trip.options];
    if (filter === "CHEAPEST") {
      return list.sort((a, b) => a.costInr - b.costInr);
    }
    if (filter === "FASTEST") {
      return list.sort((a, b) => a.etaMin - b.etaMin);
    }
    return list.sort((a, b) => {
      if (a.score === null && b.score === null) return 0;
      if (a.score === null) return 1;
      if (b.score === null) return -1;
      return a.score - b.score;
    });
  }, [trip, filter]);

  const appQuotes = useMemo(() => {
    const list = [...(appQuotesQuery.data ?? [])];
    return list.sort((a, b) => a.priceInr - b.priceInr);
  }, [appQuotesQuery.data]);

  const handleFile = async (file: File) => {
    if (!ALLOWED_TYPES.has(file.type)) {
      showToast("Please upload a PNG, JPEG, or WebP screenshot.", "error");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      showToast("Screenshot must be under 5 MB.", "error");
      return;
    }
    try {
      await uploadMutation.mutateAsync(file);
      showToast("Prices updated from screenshot");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Screenshot upload failed.", "error");
    }
  };

  return (
    <div>
      <HeaderHero
        title="Compare every way to go"
        subtitle="Metro, bus, cab, auto and bike taxi — side by side."
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 mt-6 lg:-mt-12 space-y-6">
        <Card
          header={
            <div className="flex flex-wrap items-center justify-between gap-3 w-full">
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Sort options">
                <Chip selected={filter === "ALL"} onClick={() => setFilter("ALL")}>
                  All
                </Chip>
                <Chip selected={filter === "CHEAPEST"} onClick={() => setFilter("CHEAPEST")}>
                  Cheapest
                </Chip>
                <Chip selected={filter === "FASTEST"} onClick={() => setFilter("FASTEST")}>
                  Fastest
                </Chip>
              </div>
              <label className="inline-flex h-10 items-center gap-2 rounded-control border border-line bg-surface px-3.5 text-sm font-medium text-ink-900 hover:bg-surface-alt cursor-pointer">
                <Upload className="h-4 w-4 text-brand-600" aria-hidden="true" />
                <span>{uploadMutation.isPending ? "Reading prices…" : "Add cab screenshot"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadMutation.isPending}
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                  }}
                />
              </label>
            </div>
          }
        >
          {tripQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : tripQuery.isError ? (
            <ErrorState
              message={
                tripQuery.error instanceof Error
                  ? tripQuery.error.message
                  : "Could not load options."
              }
              onRetry={() => tripQuery.refetch()}
            />
          ) : options.length === 0 ? (
            <EmptyState
              icon={ArrowLeftRight}
              title="No options yet"
              hint="Plan a trip from the Dashboard to compare all modes."
            />
          ) : (
            <div className="space-y-3">
              {options.map((option) => (
                <OptionRow
                  key={option.mode}
                  option={option}
                  isBest={option.mode === trip?.best.mode && !option.excludedReason}
                />
              ))}
            </div>
          )}
        </Card>

        <Card
          header={
            <div>
              <h2 className="text-lg font-semibold text-ink-900">
                App-by-app ride pricing (Uber · Ola · Rapido)
              </h2>
              <p className="text-sm text-ink-500">
                Bengaluru RTA auto tariff (₹36 base / ₹18/km) and ride-app rate cards, plus live
                screenshot OCR overrides.
              </p>
            </div>
          }
        >
          {appQuotesQuery.isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-14 w-full" />
              <Skeleton className="h-14 w-full" />
            </div>
          ) : appQuotes.length === 0 ? (
            <p className="text-sm text-ink-500">No app quotes available right now.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {appQuotes.map((q) => (
                <div
                  key={`${q.app}-${q.product}`}
                  className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface-alt px-4 py-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ModeIcon mode={q.mode} size="sm" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-sm text-ink-900">{q.product}</span>
                        {q.surge && <Badge variant="warning">Surge {q.surgeMultiplier}x</Badge>}
                        <Badge variant="neutral">{priceSourceLabel(q.priceSource)}</Badge>
                      </div>
                      <p className="text-xs text-ink-500 tabular-nums">
                        {formatMinutes(q.pickupMin)} pickup + {formatMinutes(q.tripMin)} ride
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-[15px] font-bold tabular-nums text-ink-900">
                      {formatInr(q.priceInr)}
                    </span>
                    <a
                      href={q.url}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`Open ${q.product} in ${q.app}`}
                      className="inline-flex h-9 items-center gap-1 rounded-control border border-line bg-surface px-2.5 text-xs font-medium text-ink-900 hover:bg-surface-alt"
                    >
                      <span>Open</span>
                      <ExternalLink className="h-3.5 w-3.5 text-ink-500" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
