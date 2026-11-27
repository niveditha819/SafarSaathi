import { BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Slider } from "@/components/ui/Slider";
import { Toggle } from "@/components/ui/Toggle";
import { useToast } from "@/components/ui/useToast";
import { useRules, useSaveRules } from "@/hooks/useSafarApi";
import { ApiError, api } from "@/lib/api";
import { formatInr, formatMinutes, modeLabel } from "@/lib/format";
import type { Mode, Rules } from "@/lib/types";

const ALL_MODES: Mode[] = ["METRO", "BUS", "CAB", "AUTO", "BIKE_TAXI"];

export default function Settings() {
  const { showToast } = useToast();
  const rulesQuery = useRules();
  const saveRules = useSaveRules();
  const [form, setForm] = useState<Rules | null>(null);
  const [pushSupported] = useState(
    () =>
      typeof window !== "undefined" &&
      "Notification" in window &&
      "serviceWorker" in navigator &&
      Boolean(import.meta.env.VITE_VAPID_PUBLIC_KEY),
  );

  useEffect(() => {
    document.title = "Settings · SafarSaathi";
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
    <div>
      <HeaderHero
        title="Your travel rules"
        subtitle="Set your budget, walking comfort, and preferred ways to travel across Bengaluru."
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 mt-6 lg:-mt-12 space-y-6">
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
              <div className="space-y-4">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-32 w-full" />
              </div>
            </Card>
          )
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card
                header={<h2 className="text-lg font-semibold text-ink-900">Budget &amp; timing</h2>}
              >
                <div className="space-y-6">
                  <Slider
                    label="Maximum trip budget"
                    min={50}
                    max={5000}
                    step={10}
                    value={form.maxBudgetInr}
                    valueLabel={formatInr(form.maxBudgetInr)}
                    helper="Options above this limit are filtered unless all options exceed it."
                    onChange={(maxBudgetInr) => setForm((p) => (p ? { ...p, maxBudgetInr } : p))}
                  />
                  <Slider
                    label="Arrival buffer"
                    min={0}
                    max={30}
                    step={1}
                    value={form.bufferMin}
                    valueLabel={formatMinutes(form.bufferMin)}
                    helper="Extra minutes before event start."
                    onChange={(bufferMin) => setForm((p) => (p ? { ...p, bufferMin } : p))}
                  />
                  <Slider
                    label="Maximum walk distance"
                    min={3}
                    max={30}
                    step={1}
                    value={form.maxWalkMin}
                    valueLabel={formatMinutes(form.maxWalkMin)}
                    helper="Total walking time to and from stations."
                    onChange={(maxWalkMin) => setForm((p) => (p ? { ...p, maxWalkMin } : p))}
                  />
                </div>
              </Card>

              <Card
                header={<h2 className="text-lg font-semibold text-ink-900">Mode preferences</h2>}
              >
                <div className="space-y-5">
                  <div>
                    <p className="text-sm font-medium text-ink-900 mb-2">Preferred modes</p>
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

                  <div>
                    <p className="text-sm font-medium text-ink-900 mb-2">Avoid modes</p>
                    <div className="flex flex-wrap gap-2">
                      {ALL_MODES.map((mode) => (
                        <Chip
                          key={mode}
                          selected={form.avoidModes.includes(mode)}
                          onClick={() => toggleAvoid(mode)}
                        >
                          {modeLabel(mode)}
                        </Chip>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-line pt-4 space-y-2">
                    <Toggle
                      label="Avoid bike taxi in rain"
                      helper="Automatically hide two-wheeler rides when rain probability is high."
                      checked={form.rainAvoidTwoWheeler}
                      onChange={(rainAvoidTwoWheeler) =>
                        setForm((p) => (p ? { ...p, rainAvoidTwoWheeler } : p))
                      }
                    />
                    <Toggle
                      label="Voice alerts"
                      helper="Speak leave-now reminders aloud."
                      checked={form.voiceEnabled}
                      onChange={(voiceEnabled) => setForm((p) => (p ? { ...p, voiceEnabled } : p))}
                    />
                  </div>

                  <Input
                    label="Home location label"
                    value={form.homeLabel}
                    onChange={(e) =>
                      setForm((p) => (p ? { ...p, homeLabel: e.target.value } : p))
                    }
                    helper="Fallback starting point when GPS is unavailable."
                  />

                  {pushSupported && (
                    <Button variant="secondary" size="sm" onClick={() => void handleEnablePush()}>
                      <BellRing className="h-4 w-4" aria-hidden="true" />
                      <span>Enable alerts</span>
                    </Button>
                  )}
                </div>
              </Card>
            </div>

            {isDirty && saved && (
              <div className="sticky bottom-20 md:bottom-6 z-30 flex items-center justify-between gap-4 rounded-card border border-brand-200 bg-surface px-5 py-3.5 shadow-pop">
                <p className="text-sm font-medium text-ink-900">You have unsaved rule changes.</p>
                <div className="flex items-center gap-2.5">
                  <Button variant="ghost" size="sm" onClick={() => setForm(saved)}>
                    Discard
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    loading={saveRules.isPending}
                  >
                    Save changes
                  </Button>
                </div>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
