import { ArrowLeftRight, ExternalLink, Upload } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { OptionRow } from "@/components/trip/OptionRow";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/useToast";
import { useNextTrip, useRideLinks, useUploadScreenshot } from "@/hooks/useSafarApi";
import { ApiError } from "@/lib/api";

type CompareFilter = "ALL" | "CHEAPEST" | "FASTEST";

const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export default function Compare() {
  const { showToast } = useToast();
  const tripQuery = useNextTrip();
  const rideLinksQuery = useRideLinks();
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

        {rideLinksQuery.data && (
          <Card
            header={
              <div>
                <h2 className="text-lg font-semibold text-ink-900">Check live app fares</h2>
                <p className="text-sm text-ink-500">
                  Open Uber, Ola, or Rapido directly — then upload a screenshot above to compare
                  with live surge prices.
                </p>
              </div>
            }
          >
            <div className="flex flex-wrap gap-3">
              {(
                [
                  ["Uber", rideLinksQuery.data.uber],
                  ["Ola", rideLinksQuery.data.ola],
                  ["Rapido", rideLinksQuery.data.rapido],
                ] as const
              ).map(([name, link]) => (
                <a
                  key={name}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-control border border-line bg-surface px-4 text-sm font-medium text-ink-900 hover:bg-surface-alt transition-colors"
                >
                  <span>Open {name}</span>
                  <ExternalLink className="h-4 w-4 text-ink-500" aria-hidden="true" />
                </a>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
