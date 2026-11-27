import { Upload } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { OptionRow } from "@/components/trip/OptionRow";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { useToast } from "@/components/ui/useToast";
import { MOCK_TRIP } from "@/mocks/trip";

type CompareFilter = "ALL" | "CHEAPEST" | "FASTEST";

export default function Compare() {
  const { showToast } = useToast();
  const [filter, setFilter] = useState<CompareFilter>("ALL");

  useEffect(() => {
    document.title = "Compare · SafarSaathi";
  }, []);

  const options = useMemo(() => {
    const list = [...MOCK_TRIP.options];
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
  }, [filter]);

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
                <span>Add cab screenshot</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      showToast(`Queued ${file.name} for price extraction.`, "info");
                    }
                  }}
                />
              </label>
            </div>
          }
        >
          <div className="space-y-3">
            {options.map((option) => (
              <OptionRow
                key={option.mode}
                option={option}
                isBest={option.mode === MOCK_TRIP.best.mode && !option.excludedReason}
              />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
