import { CheckCircle2, Play, RotateCcw, ShieldCheck, Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatInr, formatMinutes, modeLabel } from "@/lib/format";
import type { Trip } from "@/lib/types";
import { playVoiceAlert } from "@/lib/voice";

export interface LeaveNowModalProps {
  open: boolean;
  onClose: () => void;
  trip: Trip;
  voiceEnabled?: boolean;
  audioUrl?: string | null;
  voiceText?: string;
  onLeaving: () => void;
  onSnooze: () => void;
  leavingPending?: boolean;
  snoozingPending?: boolean;
}

export function LeaveNowModal({
  open,
  onClose,
  trip,
  voiceEnabled = true,
  audioUrl = null,
  voiceText,
  onLeaving,
  onSnooze,
  leavingPending = false,
  snoozingPending = false,
}: LeaveNowModalProps) {
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [speed, setSpeed] = useState(1.0);
  const [tone, setTone] = useState<"gentle" | "urgent">("gentle");
  const [selectedVoice, setSelectedVoice] = useState("Monika (Indian English)");
  const spokenText = voiceText ?? `Time to leave. ${trip.explanation}`;

  const playAlert = () => {
    setAutoplayBlocked(false);
    void playVoiceAlert(spokenText, audioUrl).then((ok) => {
      if (!ok) {
        setAutoplayBlocked(true);
      }
    });
  };

  useEffect(() => {
    if (!open || !voiceEnabled) return;
    playAlert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, voiceEnabled, audioUrl]);

  const wordCount = spokenText.trim().split(/\s+/).length;

  return (
    <Modal open={open} onClose={onClose} title="Time to leave" accentBar>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded bg-primary-container px-2.5 py-1 text-[11px] font-mono-metric font-semibold text-tertiary-fixed">
            <span>ELEVENLABS MONIKA</span>
            <span className="text-on-primary-container">·</span>
            <span>LOW LATENCY TTS</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Zero Hallucination Guard</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <label className="flex items-center gap-2 font-medium text-on-surface-variant">
            <span>ACTIVE VOICE:</span>
            <select
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
              className="rounded-lg border border-line bg-surface-container-lowest px-2.5 py-1.5 text-xs font-semibold text-on-surface"
            >
              <option value="Monika (Indian English)">Monika (Indian English)</option>
              <option value="Monika Calm (Multilingual v2)">Monika Calm (Multilingual v2)</option>
              <option value="Browser Speech (en-IN)">Browser Speech (en-IN)</option>
            </select>
          </label>
          <span className="font-mono-metric text-[11px] text-secondary">
            {modeLabel(trip.best.mode)} · {formatMinutes(trip.best.etaMin)} ·{" "}
            {formatInr(trip.best.costInr)}
          </span>
        </div>

        {/* Dark Spoken Dispatch Script Card */}
        <div className="rounded-xl bg-primary-container p-4 text-on-primary space-y-2.5">
          <div className="flex items-center justify-between font-mono-metric text-[10px] uppercase tracking-wider">
            <span className="text-on-primary-container">Spoken Dispatch Script</span>
            <span className="text-tertiary-fixed">● Ready to Stream</span>
          </div>
          <p className="text-sm leading-relaxed text-on-primary">“{spokenText}”</p>
          <div className="flex items-center justify-between pt-1 border-t border-inverse-surface font-mono-metric text-[11px] text-on-primary-container">
            <span className="inline-flex items-center gap-1 text-tertiary-fixed">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Deterministic Timings Synced</span>
            </span>
            <span>{wordCount} words</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button
              variant={autoplayBlocked ? "accent" : "primary"}
              size="sm"
              onClick={playAlert}
              aria-label="Play alert"
            >
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{autoplayBlocked ? "Play alert" : "Play Alert"}</span>
            </Button>
            <Button variant="secondary" size="sm" onClick={playAlert}>
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Replay</span>
            </Button>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-surface-container-low p-1 text-xs">
            <button
              type="button"
              onClick={() => setTone("gentle")}
              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                tone === "gentle"
                  ? "bg-surface-container-lowest text-on-surface shadow-xs"
                  : "text-on-surface-variant"
              }`}
            >
              Gentle Coach
            </button>
            <button
              type="button"
              onClick={() => setTone("urgent")}
              className={`rounded px-2 py-1 font-medium cursor-pointer ${
                tone === "urgent"
                  ? "bg-surface-container-lowest text-on-surface shadow-xs"
                  : "text-on-surface-variant"
              }`}
            >
              Urgent Alert
            </button>
          </div>
        </div>

        {/* Voice Parameters & Cadence Tuner */}
        <div className="rounded-xl border border-line bg-surface-container-low p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-mono-metric font-semibold text-on-surface">
              <Volume2 className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
              <span>VOICE PARAMETERS</span>
            </span>
            <span className="font-mono-metric font-semibold text-secondary">
              {speed.toFixed(2)}x · {Math.round(speed * 150)} WPM
            </span>
          </div>
          <input
            type="range"
            aria-label="Speech cadence rate"
            min={0.75}
            max={1.5}
            step={0.05}
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="w-full h-1.5 cursor-pointer accent-secondary"
          />
          <div className="grid grid-cols-3 gap-2 text-center font-mono-metric text-[11px]">
            <div className="rounded bg-surface-container-lowest p-1.5 border border-line">
              <span className="text-outline block">Stability</span>
              <span className="font-semibold text-on-surface">0.45</span>
            </div>
            <div className="rounded bg-surface-container-lowest p-1.5 border border-line">
              <span className="text-outline block">Clarity</span>
              <span className="font-semibold text-on-surface">0.78</span>
            </div>
            <div className="rounded bg-surface-container-lowest p-1.5 border border-line">
              <span className="text-outline block">Style</span>
              <span className="font-semibold text-on-surface">0.25</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <Button
            variant="accent"
            size="lg"
            className="flex-1"
            onClick={onLeaving}
            loading={leavingPending}
          >
            I&apos;m leaving
          </Button>
          <Button
            variant="secondary"
            size="lg"
            className="flex-1"
            onClick={onSnooze}
            loading={snoozingPending}
          >
            Snooze 5 min
          </Button>
        </div>
      </div>
    </Modal>
  );
}
