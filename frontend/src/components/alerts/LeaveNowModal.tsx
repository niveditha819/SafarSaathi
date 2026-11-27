import { Volume2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ModeIcon } from "@/components/trip/ModeIcon";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatInr, formatMinutes, modeLabel } from "@/lib/format";
import type { Trip } from "@/lib/types";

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
  const spokenText = voiceText ?? `Time to leave. ${trip.explanation}`;

  const playBrowserSpeech = () => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenText);
      const voices = window.speechSynthesis.getVoices?.() ?? [];
      const indianVoice = voices.find((v) => v.lang.toLowerCase().includes("en-in"));
      if (indianVoice) {
        utterance.voice = indianVoice;
      }
      utterance.lang = "en-IN";
      utterance.rate = 1;
      window.speechSynthesis.speak(utterance);
    }
  };

  const playAlert = () => {
    setAutoplayBlocked(false);
    if (audioUrl) {
      const audio = new Audio(audioUrl);
      const result = audio.play();
      if (result && typeof result.catch === "function") {
        result.catch(() => {
          setAutoplayBlocked(true);
        });
      }
      return;
    }
    playBrowserSpeech();
  };

  useEffect(() => {
    if (!open || !voiceEnabled) return;
    playAlert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, voiceEnabled, audioUrl]);

  return (
    <Modal open={open} onClose={onClose} title="Time to leave" accentBar>
      <div className="space-y-5">
        <div className="flex items-center gap-3.5">
          <ModeIcon mode={trip.best.mode} size="lg" />
          <div>
            <p className="text-lg font-semibold text-ink-900">
              Take the {modeLabel(trip.best.mode)}
            </p>
            <p className="text-sm text-ink-500 tabular-nums">
              {formatMinutes(trip.best.etaMin)} · {formatInr(trip.best.costInr)} ·{" "}
              {trip.event.title}
            </p>
          </div>
        </div>

        <div className="rounded-control border border-brand-200 bg-brand-50 p-3.5 text-sm text-ink-900">
          {spokenText}
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            variant={autoplayBlocked ? "primary" : "ghost"}
            size="sm"
            onClick={playAlert}
            aria-label="Play alert"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            <span>{autoplayBlocked ? "Play alert" : "Replay voice"}</span>
          </Button>
          {autoplayBlocked && (
            <span className="text-xs text-ink-500">Tap Play alert to hear audio</span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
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
