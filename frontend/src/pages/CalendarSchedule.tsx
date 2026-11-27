import {
  Calendar,
  CheckCircle2,
  Clock,
  FastForward,
  History as HistoryIcon,
  MapPin,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/useToast";
import {
  useFastForward,
  useHealth,
  useHistory,
  useNextTrip,
  useSimulateLate,
  useTodayEvents,
} from "@/hooks/useSafarApi";
import { api } from "@/lib/api";
import { formatInr, formatTime, modeLabel } from "@/lib/format";

const TIMELINE_NODES = [
  { hhmm: "08:40", label: "Pre-trip Wakeup", tag: "SCENARIO 1", sub: "Route & rain check" },
  { hhmm: "09:05", label: "Leave Voice Alert", tag: "HOT TRIGGER", sub: "Audio & Push active" },
  { hhmm: "09:52", label: "Late Trigger (Spike)", tag: "CRITICAL", sub: "Approval draft ready" },
  { hhmm: "10:15", label: "Arrived & Verified", tag: "LOGGED", sub: "Audit & savings logged" },
] as const;

export default function CalendarSchedule() {
  const { showToast } = useToast();
  const healthQuery = useHealth();
  const eventsQuery = useTodayEvents();
  const tripQuery = useNextTrip();
  const historyQuery = useHistory();
  const fastForward = useFastForward();
  const simulateLate = useSimulateLate();

  const [simClock, setSimClock] = useState("08:40");
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    document.title = "Calendar & Schedule · SafarSaathi";
  }, []);

  const trip = tripQuery.data;
  const events = eventsQuery.data ?? [];
  const history = historyQuery.data ?? [];
  const demoMode = healthQuery.data?.demoMode ?? true;

  const handleTimeStep = async (hhmm: string) => {
    setSimClock(hhmm);
    if (hhmm === "09:52" && trip) {
      await simulateLate.mutateAsync(trip.tripId);
      showToast("Simulated 09:52 AM delay — draft created", "info");
      return;
    }
    await fastForward.mutateAsync(hhmm);
    showToast(`Virtual clock moved to ${hhmm} IST`, "info");
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 space-y-6">
      {demoMode && (
        <div className="rounded-xl bg-primary-container px-4 py-2.5 text-xs text-on-primary flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-metric">
            <strong className="text-tertiary-fixed">DEMO MODE ACTIVE</strong> · Fast-forward clock
            simulates time triggers, telemetry sweeps &amp; EventBridge alert dispatchers.
          </span>
          <span className="font-mono-metric text-[11px] font-semibold text-tertiary-fixed">
            ● SIM ENGINE V2.4 RUNNING
          </span>
        </div>
      )}

      {/* Header */}
      <div className="rounded-xl border border-line bg-surface-container-lowest p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-surface-container-low text-secondary">
            <Calendar className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-bold text-on-surface">
                Transit Schedule &amp; Calendar
              </h1>
              <Badge variant="info">G-CAL SYNC</Badge>
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5">
              demo@safarsaathi.app · Synced with Google Calendar MCP
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="sm"
          loading={syncing}
          onClick={async () => {
            setSyncing(true);
            try {
              await api.getNextTrip(true);
              await tripQuery.refetch();
              await eventsQuery.refetch();
              showToast("Calendar & transit synced");
            } finally {
              setSyncing(false);
            }
          }}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Sync Now</span>
        </Button>
      </div>

      {/* Hackathon Time Machine Simulator */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <FastForward className="h-5 w-5 text-secondary" aria-hidden="true" />
            <div>
              <h2 className="font-display text-base font-semibold text-on-surface">
                Hackathon Time Machine Simulator
              </h2>
              <p className="text-xs text-on-surface-variant">
                Step forward through live commute triggers to audit voice warnings and reroutes
              </p>
            </div>
          </div>
          <div className="rounded-lg bg-surface-container-low px-3 py-1.5 font-mono-metric text-xs">
            <span className="text-outline mr-2">VIRTUAL COMMUTE CLOCK</span>
            <strong className="text-on-surface text-sm">{simClock} IST</strong>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {TIMELINE_NODES.map((node) => {
            const active = simClock === node.hhmm;
            return (
              <button
                key={node.hhmm}
                type="button"
                onClick={() => void handleTimeStep(node.hhmm)}
                className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                  active
                    ? "border-secondary bg-surface-container-low shadow-xs"
                    : "border-line bg-surface-container-lowest hover:bg-surface-container-low/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-metric text-xs font-bold text-on-surface">
                    {node.hhmm}
                  </span>
                  <span className="rounded bg-surface-container-high px-1.5 py-0.5 font-mono-metric text-[10px] font-semibold text-on-secondary-container">
                    {node.tag}
                  </span>
                </div>
                <p className="mt-1.5 text-sm font-semibold text-on-surface">{node.label}</p>
                <p className="text-[11px] text-on-surface-variant">{node.sub}</p>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Scheduled Calendar Engagements */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-on-surface">
              Scheduled Calendar Engagements{" "}
              <span className="ml-1 rounded bg-surface-container-high px-2 py-0.5 font-mono-metric text-xs">
                {events.length} EVENTS
              </span>
            </h2>
          </div>

          {eventsQuery.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            events.map((evt, idx) => (
              <Card key={evt.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono-metric text-[11px]">
                      <span className="font-semibold text-secondary">{formatTime(evt.start)}</span>
                      <Badge variant="neutral">CALENDAR EVENT</Badge>
                      {idx === 0 && <Badge variant="brand">SAFAR CHOICE</Badge>}
                    </div>
                    <h3 className="font-display text-lg font-semibold text-on-surface mt-1">
                      {evt.title}
                    </h3>
                    <p className="flex items-center gap-1.5 text-xs text-on-surface-variant mt-0.5">
                      <MapPin className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                      <span>{evt.location || "No location set"}</span>
                    </p>
                  </div>
                  {idx === 0 && trip && (
                    <div className="text-right font-mono-metric">
                      <span className="text-base font-bold text-on-tertiary-container">
                        {formatInr(trip.best.costInr)} Est.
                      </span>
                      <span className="block text-[11px] text-on-surface-variant">
                        {modeLabel(trip.best.mode)} · {trip.best.etaMin} min
                      </span>
                    </div>
                  )}
                </div>

                {idx === 0 && trip && (
                  <div className="mt-4 rounded-xl bg-surface-container-low p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-metric text-[11px]">
                      <span className="text-on-surface font-semibold">
                        LEAVE AT {formatTime(trip.leaveAt)} · TRANSIT DURATION: {trip.best.etaMin} MIN
                      </span>
                      <Badge variant="brand">STATUS: {trip.state}</Badge>
                    </div>
                    <p className="text-xs text-on-surface-variant">{trip.explanation}</p>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>

        {/* Right Column: Engine Telemetry Audit + Recent History */}
        <aside className="lg:col-span-4 space-y-6">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-mono-metric text-xs font-bold uppercase text-outline">
                Engine Telemetry Audit
              </h2>
              <Badge variant="success">PASSING</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-surface-container-low p-3">
                <span className="text-[11px] text-on-surface-variant block">Time Saved / Day</span>
                <span className="font-mono-metric text-xl font-bold text-on-surface">14 min</span>
              </div>
              <div className="rounded-lg bg-surface-container-low p-3">
                <span className="text-[11px] text-on-surface-variant block">Surge Avoided</span>
                <span className="font-mono-metric text-xl font-bold text-secondary">₹275</span>
              </div>
            </div>
            <div className="mt-3 rounded-lg bg-surface-container-low p-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-on-surface">Engine Repeatability</span>
              <span className="inline-flex items-center gap-1 font-mono-metric font-bold text-on-tertiary-container">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>100% PASS</span>
              </span>
            </div>
          </Card>

          <Card
            header={
              <div className="flex items-center gap-2">
                <HistoryIcon className="h-4 w-4 text-secondary" aria-hidden="true" />
                <h2 className="font-display text-base font-semibold text-on-surface">
                  Recent Audit Log
                </h2>
              </div>
            }
          >
            {historyQuery.isLoading ? (
              <Skeleton className="h-24 w-full" />
            ) : history.length === 0 ? (
              <p className="text-xs text-on-surface-variant">No actions logged yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {history.slice(0, 6).map((item, i) => (
                  <li
                    key={`${item.ts}-${i}`}
                    className="rounded-lg border border-line bg-surface-container-low px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="brand">{item.action}</Badge>
                      <span className="font-mono-metric text-[10px] text-outline flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {formatTime(item.ts)}
                      </span>
                    </div>
                    <p className="mt-1 text-on-surface">{item.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
