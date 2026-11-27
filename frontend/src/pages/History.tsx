import { History as HistoryIcon } from "lucide-react";
import { useEffect, useMemo } from "react";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatIstDayGroup, formatTime } from "@/lib/format";
import type { HistoryItem } from "@/lib/types";
import { MOCK_HISTORY } from "@/mocks/trip";

export default function History() {
  useEffect(() => {
    document.title = "History · SafarSaathi";
  }, []);

  const items: HistoryItem[] = MOCK_HISTORY;

  const grouped = useMemo(() => {
    const map = new Map<string, HistoryItem[]>();
    for (const item of items) {
      const label = formatIstDayGroup(item.ts);
      const list = map.get(label) ?? [];
      list.push(item);
      map.set(label, list);
    }
    return Array.from(map.entries());
  }, [items]);

  return (
    <div>
      <HeaderHero
        title="Your trips"
        subtitle="Recommendations, alerts, and approved messages logged in one timeline."
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 mt-6 lg:-mt-12 space-y-6">
        {grouped.length === 0 ? (
          <Card>
            <EmptyState
              icon={HistoryIcon}
              title="No trips yet"
              hint="Your planned trips, alerts, and sent messages will appear here."
            />
          </Card>
        ) : (
          grouped.map(([dayLabel, entries]) => (
            <Card
              key={dayLabel}
              header={<h2 className="text-lg font-semibold text-ink-900">{dayLabel}</h2>}
            >
              <ul className="space-y-3">
                {entries.map((entry, idx) => (
                  <li
                    key={`${entry.ts}-${idx}`}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-control border border-line bg-surface-alt px-4 py-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="brand">{entry.action}</Badge>
                        <span className="text-xs font-medium tabular-nums text-ink-500">
                          {formatTime(entry.ts)}
                        </span>
                      </div>
                      <p className="text-sm text-ink-900">{entry.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
