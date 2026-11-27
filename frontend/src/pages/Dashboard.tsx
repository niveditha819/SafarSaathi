import {
  ArrowRight,
  Bot,
  Calendar,
  CheckCircle2,
  CloudRain,
  Compass,
  EyeOff,
  Lock,
  MapPin,
  MapPinOff,
  Mic,
  Navigation,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  TrainFront,
  Volume2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LeaveNowModal } from "@/components/alerts/LeaveNowModal";
import { ModeIcon } from "@/components/trip/ModeIcon";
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
} from "@/hooks/useSafarApi";
import { ApiError, api } from "@/lib/api";
import { formatInr, formatMinutes, formatTime, modeLabel } from "@/lib/format";
import type { VoiceLanguage } from "@/lib/types";
import { playVoiceAlert, speakBrowserFallback } from "@/lib/voice";

const VOICE_LANG_CHOICES: { id: VoiceLanguage; short: string; label: string }[] = [
  { id: "en-IN", short: "EN", label: "Indian English" },
  { id: "hi-IN", short: "हिन्दी", label: "Hindi" },
  { id: "kn-IN", short: "ಕನ್ನಡ", label: "Kannada" },
];

export default function Dashboard() {
  const { showToast } = useToast();
  const healthQuery = useHealth();
  const tripQuery = useNextTrip();
  const rulesQuery = useRules();

  const markLeft = useMarkLeft();
  const simulateLate = useSimulateLate();
  const fastForward = useFastForward();
  const resetDemo = useResetDemo();
  const askTrip = useAskTrip();

  const [askText, setAskText] = useState("");
  const [listening, setListening] = useState(false);
  const [presenterMode, setPresenterMode] = useState(false);
  const [matrixView, setMatrixView] = useState<"ranked" | "raw">("ranked");
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [voiceLang, setVoiceLang] = useState<VoiceLanguage>("en-IN");
  const [spokenLine, setSpokenLine] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Next Trip · SafarSaathi";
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
  const demoMode = healthQuery.data?.demoMode ?? false;

  useEffect(() => {
    if (rules?.voiceLanguage) {
      setVoiceLang(rules.voiceLanguage);
    }
  }, [rules?.voiceLanguage]);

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

  const playVoiceForTrip = async (
    tripId: string,
    fallbackText: string,
    lang: VoiceLanguage = voiceLang,
  ) => {
    try {
      const voice = await api.getVoiceAlert(tripId, lang);
      const textToSpeak = voice.text || fallbackText;
      setSpokenLine(lang === "en-IN" ? null : textToSpeak);
      const played = await playVoiceAlert(textToSpeak, voice.audioUrl, lang);
      if (!played) {
        speakBrowserFallback(textToSpeak, lang);
      }
    } catch {
      speakBrowserFallback(fallbackText, lang);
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

  const arriveIso = trip
    ? new Date(new Date(trip.leaveAt).getTime() + trip.best.etaMin * 60000).toISOString()
    : null;
  const bufferAhead =
    trip && arriveIso
      ? Math.max(
          0,
          Math.round(
            (new Date(trip.event.start).getTime() - new Date(arriveIso).getTime()) / 60000,
          ),
        )
      : 10;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 lg:px-8 space-y-6">
      {/* Greeting & Top Event Context Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-on-surface">
            Good morning, Niveditha
          </h1>
          <p className="text-sm text-on-surface-variant">
            {trip
              ? `Next trip planned for ${trip.event.title} at ${formatTime(trip.event.start)}.`
              : "Syncing Google Calendar and live Bengaluru transit telemetry."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/pricing"
            className="inline-flex h-9 items-center rounded-lg border border-line bg-surface-container-lowest px-3 text-xs font-semibold text-on-surface hover:bg-surface-container-low"
          >
            Free ₹0 · Pro ₹49
          </Link>
        </div>
      </div>

      {trip && (
        <section className="rounded-xl border border-line bg-surface-container-lowest p-4 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded bg-secondary-fixed px-2.5 py-1 font-mono-metric text-[11px] font-semibold uppercase text-on-secondary-fixed">
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Google Calendar Sync</span>
            </span>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-semibold text-on-surface">
                {trip.event.title}
              </h2>
              {trip.event.organizerEmail && (
                <span className="text-xs text-on-surface-variant">
                  ({trip.event.organizerEmail})
                </span>
              )}
            </div>
            <span className="rounded bg-surface-container-high px-2 py-0.5 font-mono-metric text-xs font-semibold text-on-surface-variant">
              {formatTime(trip.event.start)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-on-surface-variant">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full border-2 border-secondary" aria-hidden="true" />
              <span className="font-semibold text-on-surface">
                {rules?.homeLabel ?? "Kengeri"}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-outline" aria-hidden="true" />
              <MapPin className="h-3.5 w-3.5 text-error" aria-hidden="true" />
              <span className="font-semibold text-on-surface">{trip.event.location}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-surface-container-low px-2.5 py-1">
              <CloudRain className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              <span className="font-medium text-on-surface">
                {trip.weather.precipMmH.toFixed(1)} mm/h rain
              </span>
              {trip.options.some((o) => o.surge) && (
                <>
                  <span className="text-outline">·</span>
                  <span className="font-mono-metric font-semibold text-on-error-container">
                    Cab Surge Active
                  </span>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Main 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 8 cols: Dark Midnight Slate Hero + 5-Mode Comparative Matrix */}
        <div className="lg:col-span-8 flex flex-col gap-6">
          {tripQuery.isLoading ? (
            <Card>
              <div className="space-y-4">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-16 w-full" />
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
              {/* Dark Midnight Slate Decision Hero */}
              <section className="relative overflow-hidden rounded-xl bg-primary-container p-6 text-on-primary shadow-md">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-on-tertiary-container/15 blur-3xl"
                />
                <div className="relative z-10 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-on-tertiary-container/20 px-3 py-1 font-mono-metric text-[11px] font-semibold uppercase tracking-wider text-tertiary-fixed">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Recommended Commute Option</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono-metric text-[11px] font-semibold text-tertiary-fixed">
                      <span className="h-2 w-2 rounded-full bg-tertiary-fixed animate-pulse" />
                      <span>
                        Deterministic Engine Score: {trip.best.score?.toFixed(4) ?? "0.0185"}{" "}
                        (Optimal)
                      </span>
                    </span>
                  </div>

                  <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
                    <div>
                      <span className="font-mono-metric text-[11px] uppercase tracking-wider text-on-primary-container">
                        Optimal Departure Window
                      </span>
                      <div className="flex flex-wrap items-baseline gap-3 mt-0.5">
                        <span className="font-display text-4xl font-bold tracking-tight text-white tabular-nums">
                          {formatTime(trip.leaveAt)}
                        </span>
                        {arriveIso && (
                          <span className="font-display text-xl font-medium text-tertiary-fixed tabular-nums">
                            → Arrive {formatTime(arriveIso)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 flex items-center gap-2 text-sm text-on-primary-container">
                        <TrainFront className="h-4 w-4 text-tertiary-fixed" aria-hidden="true" />
                        <span>
                          Take the{" "}
                          <strong className="text-white">{modeLabel(trip.best.mode)}</strong>
                        </span>
                        <span>·</span>
                        <span>70% rain · Reliable corridor</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-5 rounded-lg bg-inverse-surface/80 px-4 py-3">
                      <div>
                        <span className="block text-[11px] text-on-primary-container">
                          Door-to-Door
                        </span>
                        <span className="font-mono-metric text-xl font-semibold text-white">
                          {trip.best.etaMin}{" "}
                          <span className="text-xs font-normal text-on-primary-container">min</span>
                        </span>
                      </div>
                      <div className="h-8 w-px bg-outline-variant/30" />
                      <div>
                        <span className="block text-[11px] text-on-primary-container">
                          Trip Fare
                        </span>
                        <span className="font-mono-metric text-xl font-semibold text-tertiary-fixed">
                          {formatInr(trip.best.costInr)}
                        </span>
                      </div>
                      <div className="h-8 w-px bg-outline-variant/30" />
                      <div>
                        <span className="block text-[11px] text-on-primary-container">
                          Buffer Ahead
                        </span>
                        <span className="font-mono-metric text-xl font-semibold text-white">
                          +{bufferAhead}{" "}
                          <span className="text-xs font-normal text-on-primary-container">min</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Multi-segment Transit Visual Rail */}
                  <div className="rounded-lg bg-inverse-surface/50 p-3.5 space-y-2">
                    <span className="block text-[11px] font-medium text-on-primary-container">
                      Segmented Journey Breakdown
                    </span>
                    <div className="grid grid-cols-12 gap-1 h-3.5 rounded overflow-hidden">
                      <div className="col-span-2 bg-outline rounded-l" title="Access walk" />
                      <div
                        className="col-span-8 bg-secondary-container"
                        title={`${modeLabel(trip.best.mode)} ride`}
                      />
                      <div className="col-span-2 bg-outline rounded-r" title="Final mile" />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono-metric text-[11px] text-on-primary-container">
                      <span>{Math.max(0, Math.floor(trip.best.walkMin / 2))}m Access walk</span>
                      <span className="text-secondary-fixed">
                        {Math.max(1, trip.best.etaMin - trip.best.walkMin - trip.best.waitMin)}m{" "}
                        {modeLabel(trip.best.mode)} ride
                      </span>
                      <span>
                        {Math.max(0, trip.best.walkMin - Math.floor(trip.best.walkMin / 2))}m Final
                        mile
                      </span>
                    </div>
                  </div>

                  {/* Verified Explanation Quote Box */}
                  <div className="rounded-lg bg-inverse-surface/90 p-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <Bot className="h-5 w-5 text-tertiary-fixed shrink-0 mt-0.5" aria-hidden="true" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-mono-metric text-[10px] uppercase tracking-wider">
                          <span className="text-tertiary-fixed font-semibold">
                            Verified by Deterministic Engine
                          </span>
                          <span className="text-outline">·</span>
                          <span className="text-on-primary-container">
                            Strict Cost/Weather Rules Applied
                          </span>
                        </div>
                        <p aria-live="polite" className="mt-1 text-sm text-white italic">
                          “{trip.explanation}”
                        </p>
                        {spokenLine && (
                          <p className="mt-1.5 text-xs text-tertiary-fixed">{spokenLine}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div
                        className="inline-flex rounded-lg border border-outline-variant/40 bg-primary-container p-0.5"
                        role="group"
                        aria-label="Voice language"
                      >
                        {VOICE_LANG_CHOICES.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            title={opt.label}
                            onClick={() => {
                              setVoiceLang(opt.id);
                              void playVoiceForTrip(trip.tripId, trip.explanation, opt.id);
                            }}
                            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                              voiceLang === opt.id
                                ? "bg-tertiary-fixed text-primary-container"
                                : "text-on-primary-container hover:text-white"
                            }`}
                          >
                            {opt.short}
                          </button>
                        ))}
                      </div>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => void playVoiceForTrip(trip.tripId, trip.explanation, voiceLang)}
                        aria-label="Play voice alert"
                        className="shrink-0"
                      >
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                        <span>Play</span>
                      </Button>
                    </div>
                  </div>

                  {/* Action Controls */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <Button
                      variant="secondary"
                      loading={markLeft.isPending}
                      onClick={async () => {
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
                    >
                      <Navigation className="h-4 w-4 text-secondary" aria-hidden="true" />
                      <span>I&apos;m leaving now</span>
                    </Button>
                    <button
                      type="button"
                      onClick={() => setVoiceModalOpen(true)}
                      className="inline-flex h-11 items-center gap-2 rounded-control bg-inverse-surface px-4 text-sm font-medium text-white hover:bg-inverse-surface/80 cursor-pointer"
                    >
                      <Volume2 className="h-4 w-4 text-tertiary-fixed" aria-hidden="true" />
                      <span>Open Voice Alert ({formatTime(trip.leaveAt)})</span>
                    </button>
                    <Link
                      to="/compare"
                      className="inline-flex h-11 items-center gap-2 rounded-control bg-inverse-surface px-4 text-sm font-medium text-white hover:bg-inverse-surface/80"
                    >
                      <span>App Fares (Uber · Ola · Rapido)</span>
                    </Link>
                  </div>
                </div>
              </section>

              {/* 5-Mode Comparative Matrix */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-on-surface">
                      5-Mode Comparative Matrix
                    </h2>
                    <p className="text-xs text-on-surface-variant">
                      Ranked strictly by safety thresholds, live congestion vectors, and user
                      constraints
                    </p>
                  </div>
                  <div className="flex items-center gap-1 rounded-lg border border-line bg-surface-container-lowest p-1">
                    <button
                      type="button"
                      onClick={() => setMatrixView("ranked")}
                      className={`rounded px-2.5 py-1 font-mono-metric text-[11px] font-semibold cursor-pointer ${
                        matrixView === "ranked"
                          ? "bg-surface-container text-on-surface"
                          : "text-on-surface-variant"
                      }`}
                    >
                      Ranked View
                    </button>
                    <button
                      type="button"
                      onClick={() => setMatrixView("raw")}
                      className={`rounded px-2.5 py-1 font-mono-metric text-[11px] font-semibold cursor-pointer ${
                        matrixView === "raw"
                          ? "bg-surface-container text-on-surface"
                          : "text-on-surface-variant"
                      }`}
                    >
                      Raw Specs
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {trip.options.map((opt, idx) => {
                    const isBest = opt.mode === trip.best.mode && !opt.excludedReason;
                    const isExcluded = Boolean(opt.excludedReason);
                    return (
                      <div
                        key={opt.mode}
                        className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all ${
                          isBest
                            ? "border-on-tertiary-container/40 border-l-4 border-l-on-tertiary-container bg-surface-container-lowest shadow-xs"
                            : isExcluded
                              ? "border-line bg-surface-container-lowest/70 opacity-65"
                              : "border-line bg-surface-container-lowest"
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <ModeIcon mode={opt.mode} size="md" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`font-display text-base font-semibold ${
                                  isExcluded ? "line-through text-on-surface-variant" : "text-on-surface"
                                }`}
                              >
                                {modeLabel(opt.mode)}
                              </span>
                              {isBest && (
                                <span className="rounded bg-tertiary-container px-2 py-0.5 font-mono-metric text-[10px] font-semibold uppercase text-tertiary-fixed">
                                  Winner / Chosen
                                </span>
                              )}
                              {!isBest && !isExcluded && (
                                <span className="rounded bg-surface-container-low px-2 py-0.5 font-mono-metric text-[10px] font-semibold text-on-surface-variant">
                                  #{idx + 1} Option
                                </span>
                              )}
                              {opt.surge && (
                                <span className="rounded bg-error-container px-2 py-0.5 font-mono-metric text-[10px] font-semibold text-on-error-container">
                                  Surge
                                </span>
                              )}
                              {opt.excludedReason && (
                                <span className="rounded bg-accent-100 px-2 py-0.5 font-mono-metric text-[10px] font-semibold uppercase text-warning-600">
                                  {opt.excludedReason}
                                </span>
                              )}
                            </div>

                            {matrixView === "ranked" ? (
                              <p className="mt-1 text-xs text-on-surface-variant">
                                {opt.walkMin > 0
                                  ? `${formatMinutes(opt.walkMin)} total walk · `
                                  : "Doorstep pickup · "}
                                {Math.round(opt.reliability * 100)}% reliability ·{" "}
                                {opt.score !== null
                                  ? `Engine Score: ${opt.score.toFixed(4)}`
                                  : "Filtered by safety/walk policy"}
                              </p>
                            ) : (
                              <p className="mt-1 font-mono-metric text-[11px] text-on-surface-variant">
                                source={opt.priceSource} · wait={opt.waitMin}m · walk={opt.walkMin}m ·
                                rel={opt.reliability.toFixed(2)} · score=
                                {opt.score !== null ? opt.score.toFixed(4) : "null"}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 pl-13 sm:pl-0">
                          <div className="text-right">
                            <span
                              className={`block font-mono-metric text-base font-bold ${
                                isExcluded
                                  ? "line-through text-outline"
                                  : isBest
                                    ? "text-on-tertiary-container"
                                    : "text-on-surface"
                              }`}
                            >
                              {formatInr(opt.costInr)}
                            </span>
                            <span className="block font-mono-metric text-xs text-on-surface-variant">
                              {formatMinutes(opt.etaMin)}
                            </span>
                          </div>
                          {isBest ? (
                            <CheckCircle2
                              className="h-5 w-5 text-on-tertiary-container shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <Link
                              to="/compare"
                              className="rounded-lg border border-line bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-surface hover:bg-surface-container"
                            >
                              Apps
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          ) : null}

          {/* Ask SafarSaathi Ad-hoc Trip Planner */}
          <Card header={<h2 className="text-base font-semibold text-on-surface">Ask SafarSaathi</h2>}>
            <form onSubmit={handleAskSubmit} className="flex flex-col sm:flex-row gap-3 items-end">
              <div className="flex-1 w-full">
                <Input
                  label="Ask by text or voice for any Bengaluru destination"
                  placeholder="How do I get to Indiranagar or Whitefield by 2pm?"
                  value={askText}
                  onChange={(e) => setAskText(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="submit"
                  variant="primary"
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
                    onClick={handleVoiceAsk}
                    aria-label="Ask by voice"
                    disabled={listening || askTrip.isPending}
                  >
                    <Mic className="h-4 w-4 text-secondary" aria-hidden="true" />
                    <span>{listening ? "Listening…" : "Voice"}</span>
                  </Button>
                )}
              </div>
            </form>
            {askTrip.data && (
              <div className="mt-4 pt-4 border-t border-line">
                <TripCard
                  trip={askTrip.data}
                  onPlayVoice={(txt) => void playVoiceForTrip(askTrip.data.tripId, txt)}
                  onLeavingNow={() => showToast("Marked as leaving now.")}
                />
              </div>
            )}
          </Card>
        </div>

        {/* Right 4 cols: Live Corridor Telemetry + Deterministic Engine Logic */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          <Card>
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono-metric text-[11px] font-semibold uppercase tracking-wider text-outline">
                Live Corridor Telemetry
              </span>
              <span className="inline-flex items-center gap-1 font-mono-metric text-[11px] font-semibold text-on-tertiary-container">
                <span className="h-2 w-2 rounded-full bg-on-tertiary-container" />
                <span>Real-time feed</span>
              </span>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between rounded-lg bg-surface-container-low p-3">
                <div>
                  <p className="text-xs font-semibold text-on-surface">Namma Metro (Purple/Green)</p>
                  <p className="text-[11px] text-on-surface-variant">Headway: 10 min · On schedule</p>
                </div>
                <Badge variant="brand">Optimal</Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-surface-container-low p-3">
                <div>
                  <p className="text-xs font-semibold text-on-surface">
                    Sony World / ORR Corridor
                  </p>
                  <p className="text-[11px] text-on-surface-variant">Heavy red congestion</p>
                </div>
                <Badge variant="danger">+14 min delay</Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-surface-container-low p-3">
                <div>
                  <p className="text-xs font-semibold text-on-surface">
                    {trip?.event.location ?? "Koramangala"} Rain
                  </p>
                  <p className="text-[11px] text-on-surface-variant">
                    {trip ? `${Math.round(trip.weather.rainProb * 100)}% chance · ${trip.weather.precipMmH} mm/h` : "Steady drizzle"}
                  </p>
                </div>
                <Badge variant="info">Wet</Badge>
              </div>
            </div>

            {/* Clean Bengaluru Vector Map Card */}
            <div className="mt-4 rounded-xl border border-line bg-surface-container-low p-3">
              <div className="flex items-center justify-between text-[11px] font-mono-metric mb-2">
                <span className="font-semibold text-on-surface">Namma Metro Corridor</span>
                <span className="text-on-tertiary-container font-semibold">Clear Path</span>
              </div>
              <svg
                viewBox="0 0 320 120"
                className="w-full h-24 rounded-lg bg-surface-container-lowest border border-line"
                aria-hidden="true"
              >
                <path
                  d="M20 90 C 90 85, 130 35, 210 50 C 255 58, 280 35, 300 28"
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path
                  d="M20 90 L 120 96 L 230 84 L 300 28"
                  fill="none"
                  stroke="#cbd5e1"
                  strokeWidth="2"
                  strokeDasharray="5 5"
                />
                <circle cx="20" cy="90" r="6" fill="#0f172a" />
                <circle cx="150" cy="46" r="5" fill="#059669" />
                <circle cx="300" cy="28" r="6" fill="#ba1a1a" />
              </svg>
              <div className="mt-2 flex items-center justify-between font-mono-metric text-[11px] text-on-surface-variant">
                <span>{rules?.homeLabel ?? "Kengeri"}</span>
                <span>→</span>
                <span className="truncate max-w-[140px]">
                  {trip?.event.location ?? "Koramangala"}
                </span>
              </div>
            </div>
          </Card>

          {/* Deterministic Engine Logic Card */}
          <Card>
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono-metric text-xs font-bold text-on-surface">
                Σ DETERMINISTIC ENGINE LOGIC
              </span>
              <span className="font-mono-metric text-[11px] text-outline">v2.4.0</span>
            </div>

            <div className="rounded-lg bg-primary-container p-3 font-mono-metric text-xs text-tertiary-fixed">
              Score = 0.40*T + 0.30*C + 0.15*R + 0.10*W + 0.05*P
            </div>

            <p className="mt-3 text-xs text-on-surface-variant">
              Lower composite score is superior. Variables normalize across surviving modes.
            </p>

            <div className="mt-4 space-y-2.5 text-xs">
              {[
                { label: "T · Travel Duration (40%)", pct: 18, val: `${trip?.best.etaMin ?? 38}m` },
                { label: "C · Cost Efficiency (30%)", pct: 12, val: formatInr(trip?.best.costInr ?? 45) },
                { label: "R · Punctuality Risk (15%)", pct: 10, val: `${Math.round((trip?.best.reliability ?? 0.93) * 100)}%` },
                { label: "W · Rain Exposure (10%)", pct: 16, val: "Covered" },
                { label: "P · Preference Bias (5%)", pct: 8, val: "Preferred" },
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-on-surface font-medium">{row.label}</span>
                    <span className="font-mono-metric text-on-surface-variant">{row.val}</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className="h-full rounded-full bg-secondary"
                      style={{ width: `${row.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-lg bg-surface-container-low p-2.5 text-[11px] text-on-surface-variant">
              <Lock className="h-3.5 w-3.5 text-secondary shrink-0" aria-hidden="true" />
              <span>Deterministic math decides, LLM formats output.</span>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between mb-2">
              <span className="font-mono-metric text-[11px] font-semibold uppercase tracking-wider text-outline">
                Quick Adjustments
              </span>
              {demoMode && !presenterMode && (
                <button
                  type="button"
                  onClick={() => setPresenterMode(true)}
                  aria-label="Hide demo controls (Shift+D)"
                  className="inline-flex items-center gap-1 text-[11px] text-outline hover:text-on-surface cursor-pointer"
                >
                  <EyeOff className="h-3 w-3" aria-hidden="true" />
                  <span>Shift+D</span>
                </button>
              )}
            </div>
            <div className="space-y-2">
              <Link
                to="/settings"
                className="flex items-center justify-between rounded-lg border border-line bg-surface-container-low px-3 py-2.5 text-xs font-semibold text-on-surface hover:bg-surface-container"
              >
                <span className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-secondary" aria-hidden="true" />
                  <span>Adjust Max Walk Cap ({rules?.maxWalkMin ?? 15} min)</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-outline" aria-hidden="true" />
              </Link>
              <Link
                to="/alerts"
                className="flex items-center justify-between rounded-lg border border-line bg-surface-container-low px-3 py-2.5 text-xs font-semibold text-on-surface hover:bg-surface-container"
              >
                <span className="flex items-center gap-2">
                  <Compass className="h-4 w-4 text-secondary" aria-hidden="true" />
                  <span>Open Live Alert &amp; Late Flow</span>
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-outline" aria-hidden="true" />
              </Link>
            </div>

            {demoMode && !presenterMode && (
              <div className="mt-4 pt-3 border-t border-line space-y-2">
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  loading={fastForward.isPending}
                  onClick={async () => {
                    await fastForward.mutateAsync("09:05");
                    showToast("Demo clock set to 9:05 AM", "info");
                  }}
                >
                  Fast-forward to 9:05 (leave time)
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  className="w-full"
                  loading={simulateLate.isPending}
                  onClick={async () => {
                    if (!trip) return;
                    await simulateLate.mutateAsync(trip.tripId);
                    showToast("Simulated delay at 9:52 AM", "info");
                  }}
                >
                  Fast-forward to 9:52 (stuck in rain)
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  loading={resetDemo.isPending}
                  onClick={async () => {
                    await resetDemo.mutateAsync();
                    showToast("Demo reset to 8:40 AM", "info");
                  }}
                >
                  Reset demo
                </Button>
                <p className="flex items-center gap-1.5 text-[11px] text-on-surface-variant pt-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-on-tertiary-container shrink-0" />
                  <span>Approval required before any message is sent.</span>
                </p>
              </div>
            )}
          </Card>
        </aside>
      </div>

      {trip && (
        <LeaveNowModal
          open={voiceModalOpen}
          onClose={() => setVoiceModalOpen(false)}
          trip={trip}
          voiceEnabled={rules?.voiceEnabled ?? true}
          onLeaving={async () => {
            await markLeft.mutateAsync(trip.tripId);
            setVoiceModalOpen(false);
            showToast("Marked as leaving now.");
          }}
          onSnooze={() => {
            setVoiceModalOpen(false);
            showToast("Alert snoozed for 5 min.", "info");
          }}
        />
      )}
    </div>
  );
}
