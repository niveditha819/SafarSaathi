import {
  Calendar,
  Clock,
  EyeOff,
  MapPinOff,
  Mic,
  Send,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { ModeIcon } from "@/components/trip/ModeIcon";
import { ReasonList } from "@/components/trip/ReasonList";
import { TripCard } from "@/components/trip/TripCard";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useToast } from "@/components/ui/useToast";
import {
  useAskTrip,
  useFastForward,
  useHealth,
  useMarkLeft,
  useNextTrip,
  useResetDemo,
  useRules,
  useSimulateLate,
  useTodayEvents,
} from "@/hooks/useSafarApi";
import { ApiError, api } from "@/lib/api";
import {
  formatInr,
  formatIstDateLabel,
  formatMinutes,
  formatTime,
  modeLabel,
} from "@/lib/format";

export default function Dashboard() {
  const { showToast } = useToast();
  const healthQuery = useHealth();
  const tripQuery = useNextTrip();
  const eventsQuery = useTodayEvents();
  const rulesQuery = useRules();

  const markLeft = useMarkLeft();
  const simulateLate = useSimulateLate();
  const fastForward = useFastForward();
  const resetDemo = useResetDemo();
  const askTrip = useAskTrip();

  const [askText, setAskText] = useState("");
  const [listening, setListening] = useState(false);
  const [presenterMode, setPresenterMode] = useState(false);

  const speechSupported =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const handleVoiceAsk = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) return;
    const rec = new Rec();
    rec.lang = "en-IN";
    setListening(true);
    rec.onresult = (ev) => {
      const spoken = ev.results[0]?.[0]?.transcript ?? "";
      if (spoken) {
        setAskText(spoken);
        void askTrip.mutateAsync(spoken);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  useEffect(() => {
    document.title = "Dashboard · SafarSaathi";
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.shiftKey && e.key.toLowerCase() === "d") {
        setPresenterMode((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const trip = tripQuery.data;
  const rules = rulesQuery.data;
  const events = eventsQuery.data ?? [];
  const demoMode = healthQuery.data?.demoMode ?? false;

  const rainPct = trip ? Math.round(trip.weather.rainProb * 100) : 0;
  const eyebrow = trip
    ? `${formatIstDateLabel(trip.event.start)} · BENGALURU · ${rainPct}% RAIN`
    : "BENGALURU COMMUTE COMPANION";
  const subtitle = trip
    ? `Your next plan: ${trip.event.title} at ${formatTime(trip.event.start)}.`
    : "Checking your upcoming calendar and Bengaluru traffic.";

  const playVoiceForTrip = async (tripId: string, fallbackText: string) => {
    try {
      const voice = await api.getVoiceAlert(tripId);
      if (voice.audioUrl) {
        const audio = new Audio(voice.audioUrl);
        await audio.play();
        return;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(voice.text || fallbackText));
      }
    } catch {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(fallbackText));
      }
    }
  };

  const handleAskSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = askText.trim();
    if (!trimmed) return;
    try {
      await askTrip.mutateAsync(trimmed);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not plan that trip.", "error");
    }
  };

  const isNoUpcomingEvent =
    tripQuery.error instanceof ApiError && tripQuery.error.code === "NO_UPCOMING_EVENT";

  return (
    <div>
      <HeaderHero size="lg" eyebrow={eyebrow} title="Good morning, Niveditha" subtitle={subtitle} />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 mt-6 lg:-mt-12 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            {tripQuery.isLoading ? (
              <Card>
                <div className="space-y-4">
                  <Skeleton className="h-6 w-48" />
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-10 w-44" />
                </div>
              </Card>
            ) : tripQuery.isError ? (
              <Card>
                {isNoUpcomingEvent ? (
                  <EmptyState
                    icon={MapPinOff}
                    title="No upcoming trips"
                    hint="No upcoming trips — add a location to your next calendar event."
                  />
                ) : (
                  <ErrorState
                    message={
                      tripQuery.error instanceof Error
                        ? tripQuery.error.message
                        : "Can't reach SafarSaathi."
                    }
                    onRetry={() => tripQuery.refetch()}
                  />
                )}
              </Card>
            ) : trip ? (
              <>
                <TripCard
                  trip={trip}
                  leavingPending={markLeft.isPending}
                  onPlayVoice={(txt) => void playVoiceForTrip(trip.tripId, txt)}
                  onLeavingNow={async () => {
                    try {
                      await markLeft.mutateAsync(trip.tripId);
                      showToast("Marked as leaving now. Have a safe trip.");
                    } catch (err) {
                      showToast(
                        err instanceof ApiError ? err.message : "Could not update trip.",
                        "error",
                      );
                    }
                  }}
                />
                <ReasonList reasonCodes={trip.reasonCodes} />
              </>
            ) : null}

            {askTrip.data && (
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
                  Asked route
                </p>
                <TripCard
                  trip={askTrip.data}
                  onPlayVoice={(txt) => void playVoiceForTrip(askTrip.data.tripId, txt)}
                  onLeavingNow={() => showToast("Marked as leaving now.")}
                />
              </div>
            )}
          </div>

          <div className="space-y-6">
            <Card header={<h2 className="text-lg font-semibold text-ink-900">Ask SafarSaathi</h2>}>
              <form onSubmit={handleAskSubmit} className="space-y-3">
                <Input
                  label="Where are you heading?"
                  placeholder="How do I get to Indiranagar by 2pm?"
                  value={askText}
                  onChange={(e) => setAskText(e.target.value)}
                />
                <div className="flex items-center gap-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={askTrip.isPending}
                    disabled={!askText.trim() || askTrip.isPending}
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Plan trip</span>
                  </Button>
                  {speechSupported && (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={handleVoiceAsk}
                      aria-label="Ask by voice"
                      disabled={listening || askTrip.isPending}
                    >
                      <Mic className="h-4 w-4 text-brand-600" aria-hidden="true" />
                      <span>{listening ? "Listening…" : "Voice"}</span>
                    </Button>
                  )}
                </div>
              </form>
            </Card>

            <Card
              header={
                <div className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <h2 className="text-lg font-semibold text-ink-900">Today</h2>
                </div>
              }
            >
              {eventsQuery.isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-14 w-full" />
                  <Skeleton className="h-14 w-full" />
                </div>
              ) : events.length === 0 ? (
                <p className="text-sm text-ink-500">No events scheduled today.</p>
              ) : (
                <ul className="space-y-3">
                  {events.slice(0, 3).map((evt, index) => (
                    <li
                      key={evt.id}
                      className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface-alt px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p
                          className="truncate text-sm font-semibold text-ink-900"
                          title={evt.title}
                        >
                          {evt.title}
                        </p>
                        <p className="text-[13px] text-ink-500 tabular-nums truncate">
                          {formatTime(evt.start)} · {evt.location || "No location"}
                        </p>
                      </div>
                      {index === 0 && trip ? (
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
              )}
            </Card>

            {rules && (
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
                    <dd
                      className="mt-0.5 truncate font-semibold text-ink-900"
                      title={rules.homeLabel}
                    >
                      {rules.homeLabel}
                    </dd>
                  </div>
                </dl>
              </Card>
            )}

            {demoMode && !presenterMode && (
              <Card
                header={
                  <div className="flex items-center justify-between w-full">
                    <div className="flex items-center gap-2">
                      <Clock className="h-5 w-5 text-accent-600" aria-hidden="true" />
                      <h2 className="text-base font-semibold text-ink-900">Demo controls</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPresenterMode(true)}
                      aria-label="Hide demo controls (Shift+D)"
                      className="inline-flex items-center gap-1 text-xs font-medium text-ink-500 hover:text-ink-900 cursor-pointer"
                    >
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Shift+D</span>
                    </button>
                  </div>
                }
              >
                <div className="flex flex-col gap-2.5">
                  <Button
                    variant="secondary"
                    loading={fastForward.isPending}
                    onClick={async () => {
                      try {
                        await fastForward.mutateAsync("09:05");
                        showToast("Demo clock set to 9:05 AM", "info");
                      } catch (err) {
                        showToast(
                          err instanceof ApiError ? err.message : "Fast-forward failed",
                          "error",
                        );
                      }
                    }}
                  >
                    Fast-forward to 9:05 (leave time)
                  </Button>
                  <Button
                    variant="secondary"
                    loading={fastForward.isPending || simulateLate.isPending}
                    onClick={async () => {
                      if (!trip) return;
                      try {
                        await simulateLate.mutateAsync(trip.tripId);
                        showToast("Simulated delay at 9:52 AM", "info");
                      } catch (err) {
                        showToast(
                          err instanceof ApiError ? err.message : "Simulate late failed",
                          "error",
                        );
                      }
                    }}
                  >
                    Fast-forward to 9:52 (stuck in rain)
                  </Button>
                  <Button
                    variant="ghost"
                    loading={resetDemo.isPending}
                    onClick={async () => {
                      await resetDemo.mutateAsync();
                      showToast("Demo reset to 8:40 AM", "info");
                    }}
                  >
                    Reset demo
                  </Button>
                  <p className="flex items-center gap-1.5 text-xs text-ink-500 pt-1">
                    <ShieldCheck className="h-4 w-4 text-brand-600 shrink-0" aria-hidden="true" />
                    Approval required before any message is sent.
                  </p>
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
