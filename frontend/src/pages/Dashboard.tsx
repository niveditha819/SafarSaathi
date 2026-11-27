import { Calendar, Clock, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LateMessageSheet } from "@/components/alerts/LateMessageSheet";
import { LeaveNowModal } from "@/components/alerts/LeaveNowModal";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { ModeIcon } from "@/components/trip/ModeIcon";
import { ReasonList } from "@/components/trip/ReasonList";
import { TripCard } from "@/components/trip/TripCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/useToast";
import {
  formatInr,
  formatIstDateLabel,
  formatMinutes,
  formatTime,
  modeLabel,
} from "@/lib/format";
import {
  MOCK_LATE_MESSAGE,
  MOCK_RULES,
  MOCK_TODAY_EVENTS,
  MOCK_TRIP,
} from "@/mocks/trip";

export default function Dashboard() {
  const { showToast } = useToast();
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [lateSheetOpen, setLateSheetOpen] = useState(false);

  useEffect(() => {
    document.title = "Dashboard · SafarSaathi";
  }, []);

  const trip = MOCK_TRIP;
  const rules = MOCK_RULES;
  const rainPct = Math.round(trip.weather.rainProb * 100);
  const eyebrow = `${formatIstDateLabel(trip.event.start)} · BENGALURU · ${rainPct}% RAIN`;

  return (
    <div>
      <HeaderHero
        size="lg"
        eyebrow={eyebrow}
        title="Good morning, Niveditha"
        subtitle={`Your next plan: ${trip.event.title} at ${formatTime(trip.event.start)}.`}
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 mt-6 lg:-mt-12 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            <TripCard
              trip={trip}
              onLeavingNow={() => {
                showToast("Marked as leaving now. Have a safe trip.");
              }}
            />
            <ReasonList reasonCodes={trip.reasonCodes} />
          </div>

          <div className="space-y-6">
            <Card
              header={
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-ink-900">Today</h2>
                </div>
              }
            >
              <ul className="space-y-3">
                {MOCK_TODAY_EVENTS.slice(0, 3).map((evt, index) => (
                  <li
                    key={evt.id}
                    className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface-alt px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink-900" title={evt.title}>
                        {evt.title}
                      </p>
                      <p className="text-[13px] text-ink-500 tabular-nums">
                        {formatTime(evt.start)} · {evt.location}
                      </p>
                    </div>
                    {index === 0 ? (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <ModeIcon mode={trip.best.mode} size="sm" />
                        <span className="text-xs font-medium text-ink-700">
                          {modeLabel(trip.best.mode)}
                        </span>
                      </div>
                    ) : (
                      <Badge variant="neutral">Planned</Badge>
                    )}
                  </li>
                ))}
              </ul>
            </Card>

            <Card
              header={
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-5 w-5 text-brand-600" aria-hidden="true" />
                    <h2 className="text-lg font-semibold text-ink-900">Your rules</h2>
                  </div>
                  <Link
                    to="/settings"
                    className="text-sm font-medium text-brand-700 hover:underline"
                  >
                    Edit
                  </Link>
                </div>
              }
            >
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-control bg-surface-alt p-3">
                  <dt className="text-ink-500 text-xs">Budget cap</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-ink-900">
                    {formatInr(rules.maxBudgetInr)}
                  </dd>
                </div>
                <div className="rounded-control bg-surface-alt p-3">
                  <dt className="text-ink-500 text-xs">Buffer</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-ink-900">
                    {formatMinutes(rules.bufferMin)}
                  </dd>
                </div>
                <div className="rounded-control bg-surface-alt p-3">
                  <dt className="text-ink-500 text-xs">Max walk</dt>
                  <dd className="mt-0.5 font-semibold tabular-nums text-ink-900">
                    {formatMinutes(rules.maxWalkMin)}
                  </dd>
                </div>
                <div className="rounded-control bg-surface-alt p-3">
                  <dt className="text-ink-500 text-xs">Home</dt>
                  <dd className="mt-0.5 truncate font-semibold text-ink-900" title={rules.homeLabel}>
                    {rules.homeLabel}
                  </dd>
                </div>
              </dl>
            </Card>

            <Card
              header={
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-accent-600" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-ink-900">Demo controls</h2>
                </div>
              }
            >
              <div className="flex flex-col gap-2.5">
                <Button variant="secondary" onClick={() => setLeaveModalOpen(true)}>
                  Preview leave-now alert
                </Button>
                <Button variant="secondary" onClick={() => setLateSheetOpen(true)}>
                  Preview running-late
                </Button>
                <p className="flex items-center gap-1.5 text-xs text-ink-500 pt-1">
                  <ShieldCheck className="h-4 w-4 text-brand-600 shrink-0" aria-hidden="true" />
                  Approval required before any message is sent.
                </p>
              </div>
            </Card>
          </div>
        </div>
      </div>

      <LeaveNowModal
        open={leaveModalOpen}
        onClose={() => setLeaveModalOpen(false)}
        trip={trip}
        voiceEnabled={rules.voiceEnabled}
        onLeaving={() => {
          setLeaveModalOpen(false);
          showToast("Marked as leaving now.");
        }}
        onSnooze={() => {
          setLeaveModalOpen(false);
          showToast("Alert snoozed for 5 min.", "info");
        }}
      />

      <LateMessageSheet
        open={lateSheetOpen}
        onClose={() => setLateSheetOpen(false)}
        message={MOCK_LATE_MESSAGE}
        onApprove={() => {
          setLateSheetOpen(false);
          showToast("Message approved and sent.");
        }}
        onCancel={() => {
          setLateSheetOpen(false);
          showToast("Draft cancelled. Nothing sent.", "info");
        }}
      />
    </div>
  );
}
