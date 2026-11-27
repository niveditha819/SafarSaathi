import { useEffect, useState } from "react";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Input } from "@/components/ui/Input";
import { Slider } from "@/components/ui/Slider";
import { useToast } from "@/components/ui/useToast";
import { Toggle } from "@/components/ui/Toggle";
import { formatInr, formatMinutes, modeLabel } from "@/lib/format";
import type { Mode, Rules } from "@/lib/types";
import { MOCK_RULES } from "@/mocks/trip";

const ALL_MODES: Mode[] = ["METRO", "BUS", "CAB", "AUTO", "BIKE_TAXI"];

export default function Settings() {
  const { showToast } = useToast();
  const [saved, setSaved] = useState<Rules>(MOCK_RULES);
  const [form, setForm] = useState<Rules>(MOCK_RULES);

  useEffect(() => {
    document.title = "Settings · SafarSaathi";
  }, []);

  const isDirty = JSON.stringify(form) !== JSON.stringify(saved);

  const togglePreferred = (mode: Mode) => {
    setForm((prev) => {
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
      const exists = prev.avoidModes.includes(mode);
      const avoidModes = exists
        ? prev.avoidModes.filter((m) => m !== mode)
        : [...prev.avoidModes, mode];
      const preferredModes = prev.preferredModes.filter((m) => m !== mode);
      return { ...prev, avoidModes, preferredModes };
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(form);
    showToast("Rules saved");
  };

  return (
    <div>
      <HeaderHero
        title="Your travel rules"
        subtitle="Set your budget, walking comfort, and preferred ways to travel across Bengaluru."
      />

      <form
        onSubmit={handleSave}
        className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 mt-6 lg:-mt-12 space-y-6"
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card header={<h2 className="text-lg font-semibold text-ink-900">Budget &amp; timing</h2>}>
            <div className="space-y-6">
              <Slider
                label="Maximum trip budget"
                min={50}
                max={1000}
                step={10}
                value={form.maxBudgetInr}
                valueLabel={formatInr(form.maxBudgetInr)}
                helper="Options above this limit are filtered unless all options exceed it."
                onChange={(maxBudgetInr) => setForm((p) => ({ ...p, maxBudgetInr }))}
              />
              <Slider
                label="Arrival buffer"
                min={0}
                max={20}
                step={1}
                value={form.bufferMin}
                valueLabel={formatMinutes(form.bufferMin)}
                helper="Extra minutes before event start."
                onChange={(bufferMin) => setForm((p) => ({ ...p, bufferMin }))}
              />
              <Slider
                label="Maximum walk distance"
                min={5}
                max={20}
                step={1}
                value={form.maxWalkMin}
                valueLabel={formatMinutes(form.maxWalkMin)}
                helper="Total walking time to and from stations."
                onChange={(maxWalkMin) => setForm((p) => ({ ...p, maxWalkMin }))}
              />
            </div>
          </Card>

          <Card header={<h2 className="text-lg font-semibold text-ink-900">Mode preferences</h2>}>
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
                    setForm((p) => ({ ...p, rainAvoidTwoWheeler }))
                  }
                />
                <Toggle
                  label="Voice alerts"
                  helper="Speak leave-now reminders aloud."
                  checked={form.voiceEnabled}
                  onChange={(voiceEnabled) => setForm((p) => ({ ...p, voiceEnabled }))}
                />
              </div>

              <Input
                label="Home location label"
                value={form.homeLabel}
                onChange={(e) => setForm((p) => ({ ...p, homeLabel: e.target.value }))}
                helper="Fallback starting point when GPS is unavailable."
              />
            </div>
          </Card>
        </div>

        {isDirty && (
          <div className="sticky bottom-20 md:bottom-6 z-30 flex items-center justify-between gap-4 rounded-card border border-brand-200 bg-surface px-5 py-3.5 shadow-pop">
            <p className="text-sm font-medium text-ink-900">You have unsaved rule changes.</p>
            <div className="flex items-center gap-2.5">
              <Button variant="ghost" size="sm" onClick={() => setForm(saved)}>
                Discard
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save changes
              </Button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
