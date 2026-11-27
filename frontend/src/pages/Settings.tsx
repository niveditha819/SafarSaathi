import { BellRing, MapPin, RotateCcw, ShieldCheck, SlidersHorizontal, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ModeIcon } from "@/components/trip/ModeIcon";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Slider } from "@/components/ui/Slider";
import { Toggle } from "@/components/ui/Toggle";
import { useToast } from "@/components/ui/useToast";
import { useResetDemo, useRules, useSaveRules } from "@/hooks/useSafarApi";
import { ApiError, api } from "@/lib/api";
import { formatInr, formatMinutes, modeLabel } from "@/lib/format";
import type { Mode, Rules } from "@/lib/types";
import { speakBrowserFallback } from "@/lib/voice";

const ALL_MODES: Mode[] = ["METRO", "AUTO", "CAB", "BIKE_TAXI", "BUS"];

const MODE_DESCRIPTIONS: Record<Mode, string> = {
  METRO: "Namma Metro (Purple / Green / Yellow) · Highest reliability",
  AUTO: "Metered & ride-app Auto · First & last mile link",
  CAB: "Uber / Ola / Rapido Cab · Subject to rain/traffic surge",
  BIKE_TAXI: "Rapido / Ola Bike · Auto-dropped when raining",
  BUS: "BMTC City Bus (Vajra & Ordinary) · Economical corridor",
};

export default function Settings() {
  const { showToast } = useToast();
  const rulesQuery = useRules();
  const saveRules = useSaveRules();
  const resetDemo = useResetDemo();
  const [form, setForm] = useState<Rules | null>(null);
  const [pushSupported] = useState(
    () =>
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      Boolean(import.meta.env.VITE_VAPID_PUBLIC_KEY),
  );

  useEffect(() => {
    document.title = "Rules & Preferences · SafarSaathi";
  }, []);

  useEffect(() => {
    if (rulesQuery.data) {
      setForm(rulesQuery.data);
    }
  }, [rulesQuery.data]);

  const saved = rulesQuery.data;
  const isDirty = Boolean(form && saved && JSON.stringify(form) !== JSON.stringify(saved));

  const togglePreferred = (mode: Mode) => {
    setForm((prev) => {
      if (!prev) return prev;
      const exists = prev.preferredModes.includes(mode);
      const preferredModes = exists
        ? prev.preferredModes.filter((m) => m !== mode)
        : [...prev.preferredModes, mode];
      const avoidModes = prev.avoidModes.filter((m) => m !== mode);
      return { ...prev, preferredModes, avoidModes };
    });
  };

  const toggleAvoid = (mode: Mode) => {
    setForm((prev) => {
      if (!prev) return prev;
      const exists = prev.avoidModes.includes(mode);
      const avoidModes = exists
        ? prev.avoidModes.filter((m) => m !== mode)
        : [...prev.avoidModes, mode];
      const preferredModes = prev.preferredModes.filter((m) => m !== mode);
      return { ...prev, avoidModes, preferredModes };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    try {
      await saveRules.mutateAsync(form);
      showToast("Rules saved");
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : "Failed to save rules.", "error");
    }
  };

  const handleEnablePush = async () => {
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        showToast("Notification permission denied.", "error");
        return;
      }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: import.meta.env.VITE_VAPID_PUBLIC_KEY,
      });
      await api.subscribePush(sub.toJSON());
      showToast("Push alerts enabled");
    } catch {
      showToast("Could not enable push alerts.", "error");
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 lg:px-8 space-y-6">
      {/* Header matching Stitch Commute Rules & Policy Matrix */}
      <div className="rounded-xl border border-line bg-surface-container-lowest p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-container text-on-primary">
            <SlidersHorizontal className="h-5 w-5 text-tertiary-fixed" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-bold text-on-surface">
                Commute Rules &amp; Policy Matrix
              </h1>
              <Badge variant="neutral">PRD v5.2</Badge>
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5">
              Deterministic scoring engine calibrator for multimodal Bengaluru corridors.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 border border-brand-200 px-3 py-1.5 font-mono-metric text-[11px] font-semibold text-brand-700">
            <span className="h-2 w-2 rounded-full bg-brand-600" />
            <span>ENGINE IN SYNC</span>
          </span>
          <Button
            variant="secondary"
            size="sm"
            loading={resetDemo.isPending}
            onClick={async () => {
              await resetDemo.mutateAsync();
              await rulesQuery.refetch();
              showToast("Reset to Golden PRD rules", "info");
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset to Golden PRD</span>
          </Button>
        </div>
      </div>

      {rulesQuery.isLoading || !form ? (
        rulesQuery.isError ? (
          <Card>
            <ErrorState
              message={
                rulesQuery.error instanceof Error
                  ? rulesQuery.error.message
                  : "Could not load rules."
              }
              onRetry={() => rulesQuery.refetch()}
            />
          </Card>
        ) : (
          <Card>
            <Skeleton className="h-40 w-full" />
          </Card>
        )
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left 7 cols */}
            <div className="lg:col-span-7 space-y-6">
              <Card
                header={
                  <div className="flex items-center justify-between w-full">
                    <h2 className="font-display text-base font-semibold text-on-surface">
                      Mode Preferences &amp; Safety Exclusions
                    </h2>
                    <span className="font-mono-metric text-[11px] text-outline">
                      5 ACTIVE ENGINES
                    </span>
                  </div>
                }
              >
                <div className="space-y-4">
                  {ALL_MODES.map((mode) => {
                    const enabled = !form.avoidModes.includes(mode);
                    return (
                      <div
                        key={mode}
                        className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-container-low/60 px-4 py-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ModeIcon mode={mode} size="sm" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-on-surface">
                              {modeLabel(mode)}
                            </p>
                            <p className="text-xs text-on-surface-variant truncate">
                              {MODE_DESCRIPTIONS[mode]}
                            </p>
                          </div>
                        </div>
                        <Toggle
                          label=""
                          checked={enabled}
                          onChange={() => toggleAvoid(mode)}
                        />
                      </div>
                    );
                  })}

                  <div className="pt-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-outline mb-2">
                      Preferred mode bonus (P = 0)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {ALL_MODES.map((mode) => (
                        <Chip
                          key={mode}
                          selected={form.preferredModes.includes(mode)}
                          onClick={() => togglePreferred(mode)}
                        >
                          {modeLabel(mode)}
                        </Chip>
                      ))}
                    </div>
                  </div>
                </div>
              </Card>

              <Card
                header={
                  <div className="flex items-center justify-between w-full">
                    <h2 className="font-display text-base font-semibold text-on-surface">
                      Budget &amp; timing
                    </h2>
                    <span className="font-mono-metric text-[11px] text-outline">HARD RULES</span>
                  </div>
                }
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="rounded-xl bg-surface-container-low p-4">
                    <Slider
                      label="Maximum walk distance"
                      min={3}
                      max={30}
                      step={1}
                      value={form.maxWalkMin}
                      valueLabel={formatMinutes(form.maxWalkMin)}
                      onChange={(maxWalkMin) => setForm((p) => (p ? { ...p, maxWalkMin } : p))}
                    />
                  </div>
                  <div className="rounded-xl bg-surface-container-low p-4">
                    <Slider
                      label="Maximum trip budget"
                      min={50}
                      max={5000}
                      step={10}
                      value={form.maxBudgetInr}
                      valueLabel={formatInr(form.maxBudgetInr)}
                      onChange={(maxBudgetInr) => setForm((p) => (p ? { ...p, maxBudgetInr } : p))}
                    />
                  </div>
                  <div className="rounded-xl bg-surface-container-low p-4">
                    <Slider
                      label="Arrival buffer"
                      min={0}
                      max={30}
                      step={1}
                      value={form.bufferMin}
                      valueLabel={formatMinutes(form.bufferMin)}
                      onChange={(bufferMin) => setForm((p) => (p ? { ...p, bufferMin } : p))}
                    />
                  </div>
                  <div className="rounded-xl bg-surface-container-low p-4 flex flex-col justify-center">
                    <Toggle
                      label="Avoid bike taxi in rain"
                      helper="Auto-drop 2-wheelers when rain ≥ 40%"
                      checked={form.rainAvoidTwoWheeler}
                      onChange={(rainAvoidTwoWheeler) =>
                        setForm((p) => (p ? { ...p, rainAvoidTwoWheeler } : p))
                      }
                    />
                  </div>
                </div>

                <div className="mt-5">
                  <Input
                    label="Home location label"
                    value={form.homeLabel}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, homeLabel: e.target.value } : p))
                    }
                    helper="Used as Current Anchor when GPS is unavailable."
                  />
                </div>
              </Card>

              <Card
                header={
                  <div className="flex items-center justify-between w-full">
                    <h2 className="font-display text-base font-semibold text-on-surface">
                      Voice Telemetry &amp; Approval Safety
                    </h2>
                    <span className="font-mono-metric text-[11px] font-semibold text-on-tertiary-container">
                      ZERO SPAM POLICY
                    </span>
                  </div>
                }
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-container-low p-4">
                    <div>
                      <span className="font-mono-metric text-[10px] uppercase text-outline block">
                        ElevenLabs TTS Agent Voice
                      </span>
                      <p className="text-sm font-semibold text-on-surface">
                        Monika (Indian English, Calm &amp; Natural)
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        speakBrowserFallback(
                          "It is raining outside, so please leave at 9:05 AM and take the Metro. Your trip will take 38 minutes and cost ₹45.",
                        )
                      }
                    >
                      <Volume2 className="h-4 w-4 text-secondary" aria-hidden="true" />
                      <span>Test Audio Sample</span>
                    </Button>
                  </div>

                  <Toggle
                    label="Voice alerts"
                    helper="Speak leave-now reminders aloud."
                    checked={form.voiceEnabled}
                    onChange={(voiceEnabled) => setForm((p) => (p ? { ...p, voiceEnabled } : p))}
                  />

                  <div className="flex items-center justify-between rounded-xl bg-surface-container-low p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-on-surface">
                          Auto Late Message Approval Guard
                        </span>
                        <Badge variant="info">ENFORCED</Badge>
                      </div>
                      <p className="text-xs text-on-surface-variant mt-0.5">
                        Requires explicit 1-tap confirmation &amp; HMAC token before sending Gmail.
                      </p>
                    </div>
                    <ShieldCheck className="h-5 w-5 text-on-tertiary-container shrink-0" />
                  </div>

                  {pushSupported && (
                    <Button variant="secondary" size="sm" onClick={() => void handleEnablePush()}>
                      <BellRing className="h-4 w-4" aria-hidden="true" />
                      <span>Enable alerts</span>
                    </Button>
                  )}
                </div>
              </Card>
            </div>

            {/* Right 5 cols: Scoring Engine Calibrator + Destination Memory + Plans */}
            <aside className="lg:col-span-5 space-y-6">
              <Card>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-base font-semibold text-on-surface">
                    Σ Scoring Engine Calibrator
                  </h2>
                  <Badge variant="info">DETERMINISTIC</Badge>
                </div>

                <div className="rounded-xl bg-primary-container p-4 text-on-primary space-y-1.5">
                  <span className="font-mono-metric text-[10px] uppercase text-on-primary-container">
                    Deterministic Function
                  </span>
                  <p className="font-mono-metric text-xs text-tertiary-fixed">
                    Score = w₁·T + w₂·C + w₃·R + w₄·W + w₅·P
                  </p>
                  <p className="font-mono-metric text-[11px] text-white">
                    Total Weight: 1.00 (Normalized)
                  </p>
                </div>

                <div className="mt-4 space-y-3 text-xs">
                  {[
                    { name: "Time Weight (w₁)", val: "0.40", pct: 40 },
                    { name: "Cost Weight (w₂)", val: "0.30", pct: 30 },
                    { name: "Reliability & Risk (w₃)", val: "0.15", pct: 15 },
                    { name: "Rain Exposure (w₄)", val: "0.10", pct: 10 },
                    { name: "Preference Bias (w₅)", val: "0.05", pct: 5 },
                  ].map((w) => (
                    <div key={w.name} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-on-surface">{w.name}</span>
                        <span className="font-mono-metric font-bold text-on-surface">{w.val}</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-surface-container-low overflow-hidden">
                        <div
                          className="h-full rounded-full bg-secondary"
                          style={{ width: `${w.pct * 2}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card
                header={
                  <h2 className="font-display text-base font-semibold text-on-surface">
                    Destination Memory
                  </h2>
                }
              >
                <div className="space-y-2.5 text-xs">
                  {[
                    { name: "Kengeri", addr: "Primary Home Anchor, Bengaluru", tag: "PRIMARY" },
                    { name: "Koramangala 4th Block", addr: "DBMS Class & Tech Hub", tag: "WEEKDAYS" },
                    { name: "Indiranagar 100ft Rd", addr: "Project Lab & Metro Hub", tag: "SAVED" },
                  ].map((hub) => (
                    <div
                      key={hub.name}
                      className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <MapPin className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
                        <div>
                          <p className="font-semibold text-on-surface">{hub.name}</p>
                          <p className="text-[11px] text-on-surface-variant">{hub.addr}</p>
                        </div>
                      </div>
                      <span className="font-mono-metric text-[10px] font-semibold text-outline">
                        {hub.tag}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>

              <Card>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="font-display text-base font-semibold text-on-surface">
                    Safety &amp; Plans
                  </h2>
                  <Link to="/pricing" className="text-xs font-semibold text-secondary hover:underline">
                    View full pricing →
                  </Link>
                </div>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg bg-brand-50 border border-brand-200 px-3 py-2">
                    <span className="font-semibold text-on-surface">Free (Active)</span>
                    <span className="font-mono-metric font-bold text-brand-700">₹0</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
                    <span className="font-semibold text-on-surface">Pro (Auto-book + Monika)</span>
                    <span className="font-mono-metric font-bold text-on-surface">₹49 / month</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-surface-container-low px-3 py-2">
                    <span className="font-semibold text-on-surface">Business (Companies)</span>
                    <span className="font-mono-metric font-bold text-on-surface">Per employee</span>
                  </div>
                </div>
              </Card>
            </aside>
          </div>

          {isDirty && saved && (
            <div className="sticky bottom-20 lg:bottom-6 z-30 flex items-center justify-between gap-4 rounded-xl border border-secondary/30 bg-surface-container-lowest px-5 py-3.5 shadow-pop">
              <p className="text-sm font-medium text-on-surface">You have unsaved rule changes.</p>
              <div className="flex items-center gap-2.5">
                <Button variant="ghost" size="sm" onClick={() => setForm(saved)}>
                  Discard
                </Button>
                <Button type="submit" variant="primary" size="sm" loading={saveRules.isPending}>
                  Save changes
                </Button>
              </div>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
