import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  CloudRain,
  FastForward,
  Lock,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  TrainFront,
  CarTaxiFront,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/useToast";
import {
  useApproveMessage,
  useCancelMessage,
  useFastForward,
  useMarkLeft,
  useNextTrip,
  usePatchMessage,
  usePendingMessage,
  useRules,
  useSimulateLate,
} from "@/hooks/useSafarApi";
import { ApiError, api } from "@/lib/api";
import { formatInr, formatTime, modeLabel } from "@/lib/format";
import { playVoiceAlert, speakBrowserFallback } from "@/lib/voice";

const WAVEFORM_HEIGHTS = [12, 20, 28, 16, 24, 32, 14, 22, 28, 24, 16, 26, 30, 12, 20, 16, 10, 24, 14, 10];

export default function LiveAlerts() {
  const { showToast } = useToast();
  const tripQuery = useNextTrip();
  const rulesQuery = useRules();
  const pendingQuery = usePendingMessage();
  const markLeft = useMarkLeft();
  const fastForward = useFastForward();
  const simulateLate = useSimulateLate();
  const patchMessage = usePatchMessage();
  const approveMessage = useApproveMessage();
  const cancelMessage = useCancelMessage();

  const trip = tripQuery.data;
  const pendingMessage = pendingQuery.data ?? null;

  const [scenario, setScenario] = useState<"leave" | "late">(pendingMessage ? "late" : "leave");
  const [playing, setPlaying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftBody, setDraftBody] = useState(pendingMessage?.body ?? "");

  useEffect(() => {
    document.title = "Live Alert & Late Flow · SafarSaathi";
  }, []);

  useEffect(() => {
    if (pendingMessage) {
      setDraftBody(pendingMessage.body);
      setScenario("late");
    }
  }, [pendingMessage]);

  const handlePlayDispatch = async () => {
    if (!trip) return;
    setPlaying(true);
    const lang = rulesQuery.data?.voiceLanguage ?? "en-IN";
    try {
      const voice = await api.getVoiceAlert(trip.tripId, lang);
      const ok = await playVoiceAlert(voice.text, voice.audioUrl, lang);
      if (!ok) {
        speakBrowserFallback(voice.text, lang);
      }
    } catch {
      speakBrowserFallback(`Time to leave. ${trip.explanation}`, lang);
    } finally {
      window.setTimeout(() => setPlaying(false), 1800);
    }
  };

  const handleTriggerLate = async () => {
    if (!trip) {
      setScenario("late");
      return;
    }
    try {
      await simulateLate.mutateAsync(trip.tripId);
      setScenario("late");
      showToast("Simulated delay at 09:52 AM — apology draft ready for approval.", "info");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not trigger late flow.", "error");
    }
  };

  const handleApproveAndSend = async () => {
    if (!pendingMessage) return;
    try {
      if (draftBody !== pendingMessage.body) {
        await patchMessage.mutateAsync({ msgId: pendingMessage.msgId, body: draftBody });
      }
      await approveMessage.mutateAsync(pendingMessage.msgId);
      showToast("Message approved and sent");
      setEditing(false);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not send message.", "error");
    }
  };

  const handleCancelDraft = async () => {
    if (!pendingMessage) return;
    try {
      await cancelMessage.mutateAsync(pendingMessage.msgId);
      showToast("Draft cancelled. Nothing sent.", "info");
      setScenario("leave");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Could not cancel draft.", "error");
    }
  };

  const cabOpt = trip?.options.find((o) => o.mode === "CAB");

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 space-y-6">
      {/* Top Scenario Switcher */}
      <div className="rounded-xl border border-line bg-surface-container-lowest p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded bg-surface-container-high px-2.5 py-1 font-mono-metric text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
            Sim Scenario
          </span>
          <div className="flex items-center rounded-lg bg-surface-container-low p-1 gap-1">
            <button
              type="button"
              onClick={async () => {
                setScenario("leave");
                await fastForward.mutateAsync("09:05");
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono-metric text-[11px] font-semibold cursor-pointer transition-all ${
                scenario === "leave"
                  ? "bg-surface-container-lowest text-on-surface shadow-xs"
                  : "text-outline hover:text-on-surface"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-secondary" />
              <span>T-0: 09:05 AM (Leave Trigger)</span>
            </button>
            <button
              type="button"
              onClick={() => void handleTriggerLate()}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono-metric text-[11px] font-semibold cursor-pointer transition-all ${
                scenario === "late"
                  ? "bg-surface-container-lowest text-on-surface shadow-xs"
                  : "text-outline hover:text-on-surface"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-error" />
              <span>T+47: 09:52 AM (Late Intercept)</span>
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 text-on-surface-variant">
            <ShieldCheck className="h-4 w-4 text-secondary" aria-hidden="true" />
            <span>Human-in-the-Loop Safe Mode: Active</span>
          </span>
          <Badge variant="neutral">BIT CAMPUS · LAB DAY</Badge>
        </div>
      </div>

      {/* STATE 1: LEAVE NOW ALERT */}
      {scenario === "leave" && trip && (
        <section className="rounded-xl border border-line bg-surface-container-lowest p-6 shadow-xs space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-line">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary shadow-xs">
                <Bell className="h-6 w-6 text-tertiary-fixed" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-semibold text-on-surface">
                    Time to Leave Now
                  </h1>
                  <span className="rounded bg-secondary-fixed px-2.5 py-0.5 font-mono-metric text-sm font-bold text-on-secondary-fixed">
                    {formatTime(trip.leaveAt)}
                  </span>
                  <span className="rounded bg-tertiary-fixed px-2 py-0.5 font-mono-metric text-[11px] font-semibold text-on-tertiary-fixed">
                    MODE: {modeLabel(trip.best.mode).toUpperCase()}
                  </span>
                </div>
                <p className="mt-1 text-sm text-on-surface-variant">
                  {trip.event.title} ({trip.event.location}) starts at{" "}
                  <strong className="text-on-surface">{formatTime(trip.event.start)}</strong>.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="secondary"
                loading={simulateLate.isPending}
                onClick={() => void handleTriggerLate()}
              >
                <FastForward className="h-4 w-4" aria-hidden="true" />
                <span>Simulate Transit Delay</span>
              </Button>
              <Button
                variant="primary"
                loading={markLeft.isPending}
                onClick={async () => {
                  await markLeft.mutateAsync(trip.tripId);
                  showToast("Marked as en route. Have a safe commute.");
                }}
              >
                <CheckCircle2 className="h-4 w-4 text-tertiary-fixed" aria-hidden="true" />
                <span>I&apos;m on My Way</span>
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Voice Player Card */}
            <div className="lg:col-span-7 rounded-xl bg-surface-container-low p-5 flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between font-mono-metric text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-secondary">
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ElevenLabs Voice Dispatch · Monika (Neural)</span>
                </span>
                <span className="text-outline">READY</span>
              </div>

              <div className="rounded-lg bg-surface-container-lowest p-4 border border-line">
                <p className="text-sm italic text-on-surface leading-relaxed">
                  “Time to leave. {trip.explanation}”
                </p>
              </div>

              <div className="flex items-center gap-4">
                <button
                  type="button"
                  aria-label="Play ElevenLabs Monika voice"
                  onClick={() => void handlePlayDispatch()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary hover:opacity-90 cursor-pointer"
                >
                  {playing ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <div className="flex-1 flex items-center gap-1 h-8">
                  {WAVEFORM_HEIGHTS.map((h, idx) => (
                    <span
                      key={idx}
                      className={`w-1 rounded-full transition-all ${
                        playing ? "bg-on-tertiary-container animate-pulse" : "bg-secondary"
                      }`}
                      style={{ height: `${h}px` }}
                    />
                  ))}
                </div>
                <Button variant="secondary" size="sm" onClick={() => void handlePlayDispatch()}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Replay</span>
                </Button>
              </div>
            </div>

            {/* Algorithmic Friction Assessment */}
            <div className="lg:col-span-5 rounded-xl border border-line bg-surface-container-lowest p-5 space-y-3">
              <span className="font-mono-metric text-[11px] font-semibold uppercase tracking-wider text-outline">
                Algorithmic Friction Assessment
              </span>
              <div className="flex items-center justify-between rounded-lg bg-surface-container-low p-3">
                <div className="flex items-center gap-2.5">
                  <CarTaxiFront className="h-5 w-5 text-error" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-on-surface">Cab / Ola / Uber Surge</p>
                    <p className="text-[11px] text-on-surface-variant">High rain demand</p>
                  </div>
                </div>
                <div className="text-right font-mono-metric">
                  <span className="text-sm font-bold text-error">
                    {formatInr(cabOpt?.costInr ?? 320)}
                  </span>
                  <span className="block text-[10px] font-semibold text-error">Surge Active</span>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-surface-container-low p-3">
                <div className="flex items-center gap-2.5">
                  <TrainFront className="h-5 w-5 text-secondary" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-on-surface">
                      Namma Metro ({modeLabel(trip.best.mode)})
                    </p>
                    <p className="text-[11px] text-on-surface-variant">Timed to next train</p>
                  </div>
                </div>
                <div className="text-right font-mono-metric">
                  <span className="text-sm font-bold text-on-tertiary-container">
                    {formatInr(trip.best.costInr)}
                  </span>
                  <span className="block text-[10px] font-semibold text-on-tertiary-container">
                    {trip.best.etaMin} min
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs text-on-surface-variant">
                <span className="inline-flex items-center gap-1">
                  <CloudRain className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                  <span>Precipitation: {trip.weather.precipMmH} mm/h</span>
                </span>
                <span className="font-mono-metric text-[11px]">Weather lock: Metro Advised</span>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* STATE 2: RUNNING LATE & ONE-CLICK APOLOGY AUTHORIZATION */}
      {scenario === "late" && (
        <section className="space-y-6">
          <div className="rounded-xl bg-error-container p-4 text-on-error-container shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-error text-on-error">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-bold uppercase tracking-tight">
                    Running Late Detected
                  </span>
                  <span className="rounded bg-error px-2 py-0.5 font-mono-metric text-[11px] font-bold text-on-error">
                    +{pendingMessage?.minutesLate ?? 10} MIN DELAY
                  </span>
                </div>
                <p className="text-xs mt-0.5">
                  Heavy rain congestion detected on route to {trip?.event.location ?? "Koramangala"}.
                  Apology draft prepared for your explicit approval.
                </p>
              </div>
            </div>
            <Badge variant="danger">Approval Gate Active</Badge>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Transit Execution Spine + Guarantee */}
            <div className="lg:col-span-5 space-y-4">
              <Card>
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-on-surface">
                      Transit Execution Spine
                    </h2>
                    <p className="text-xs text-on-surface-variant">
                      Live telemetry vs. baseline timetable
                    </p>
                  </div>
                  <Badge variant="info">LIVE FEED</Badge>
                </div>

                <ol className="relative border-l-2 border-line ml-2.5 pl-5 space-y-5 text-xs">
                  <li className="relative">
                    <span className="absolute -left-[27px] top-0.5 h-3 w-3 rounded-full bg-on-tertiary-container ring-4 ring-surface-container-lowest" />
                    <div className="flex items-center justify-between font-semibold text-on-surface">
                      <span>Departed Origin Anchor</span>
                      <span className="font-mono-metric">09:05 AM</span>
                    </div>
                    <p className="text-on-surface-variant mt-0.5">On schedule via Namma Metro</p>
                  </li>
                  <li className="relative">
                    <span className="absolute -left-[27px] top-0.5 h-3 w-3 rounded-full bg-error ring-4 ring-error-container" />
                    <div className="flex items-center justify-between font-semibold text-error">
                      <span>Last-mile Rain Delay (Current)</span>
                      <span className="font-mono-metric">09:52 AM</span>
                    </div>
                    <p className="text-on-surface-variant mt-0.5">
                      Projected arrival +{pendingMessage?.minutesLate ?? 10} min past start
                    </p>
                  </li>
                  <li className="relative">
                    <span className="absolute -left-[27px] top-0.5 h-3 w-3 rounded-full bg-outline-variant ring-4 ring-surface-container-lowest" />
                    <div className="flex items-center justify-between font-semibold text-on-surface-variant">
                      <span>{trip?.event.title ?? "DBMS class"}</span>
                      <span className="font-mono-metric">
                        {trip ? formatTime(trip.event.start) : "10:00 AM"}
                      </span>
                    </div>
                  </li>
                </ol>
              </Card>

              <Card>
                <div className="flex items-start gap-3">
                  <Lock className="h-5 w-5 text-secondary shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <h3 className="text-sm font-semibold text-on-surface">
                      Zero Silent Automation Guarantee
                    </h3>
                    <p className="mt-1 text-xs text-on-surface-variant leading-relaxed">
                      SafarSaathi never transmits emails without your affirmative button approval and
                      a single-use HMAC-SHA256 token bound to the exact message body.
                    </p>
                  </div>
                </div>
              </Card>
            </div>

            {/* Right: One-Click Apology Authorization */}
            <div className="lg:col-span-7">
              <Card>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-line">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-on-surface">
                      One-Click Apology Authorization
                    </h2>
                    <p className="text-xs text-on-surface-variant">
                      Calibrated for Academic / Professional etiquette
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-container-low px-2.5 py-1 font-mono-metric text-xs font-semibold text-on-surface">
                    <Clock className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                    <span>TTL 10:00</span>
                  </span>
                </div>

                {!pendingMessage ? (
                  <div className="py-8 text-center space-y-3">
                    <p className="text-sm text-on-surface-variant">
                      No pending apology draft right now.
                    </p>
                    <Button
                      variant="secondary"
                      loading={simulateLate.isPending}
                      onClick={() => void handleTriggerLate()}
                    >
                      Generate Running-Late Draft
                    </Button>
                  </div>
                ) : (
                  <div className="mt-4 space-y-4">
                    <div className="flex items-center justify-between rounded-lg bg-brand-50 border border-brand-200 px-3 py-2 font-mono-metric text-[11px] text-brand-700">
                      <span>HMAC APPROVAL TOKEN READY · {pendingMessage.msgId}</span>
                      <span>Single-use</span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
                        <span className="font-mono-metric text-outline">TO:</span>
                        <span className="font-semibold text-on-surface">{pendingMessage.to}</span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
                        <span className="font-mono-metric text-outline">SUBJ:</span>
                        <span className="font-semibold text-on-surface">
                          {pendingMessage.subject}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="live-late-draft"
                          className="font-mono-metric text-[11px] font-semibold uppercase text-secondary"
                        >
                          Synthesized Context Draft (Editable)
                        </label>
                        <button
                          type="button"
                          onClick={() => setEditing((p) => !p)}
                          className="text-xs font-semibold text-secondary hover:underline cursor-pointer"
                        >
                          {editing ? "Lock preview" : "Edit draft"}
                        </button>
                      </div>
                      <textarea
                        id="live-late-draft"
                        rows={4}
                        value={draftBody}
                        readOnly={!editing}
                        onChange={(e) => setDraftBody(e.target.value)}
                        className="w-full rounded-xl border border-line bg-surface-container-low p-3.5 text-sm text-on-surface leading-relaxed read-only:opacity-90 focus:border-secondary"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      <Button
                        variant="ghost"
                        disabled={cancelMessage.isPending || approveMessage.isPending}
                        onClick={() => void handleCancelDraft()}
                      >
                        Discard / Don&apos;t Send
                      </Button>
                      <Button
                        variant="primary"
                        loading={approveMessage.isPending || patchMessage.isPending}
                        onClick={() => void handleApproveAndSend()}
                      >
                        <Send className="h-4 w-4 text-tertiary-fixed" aria-hidden="true" />
                        <span>Approve &amp; Send via Gmail</span>
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
