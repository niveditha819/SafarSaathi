import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { LateMessageSheet } from "@/components/alerts/LateMessageSheet";
import { LeaveNowModal } from "@/components/alerts/LeaveNowModal";
import { useToast } from "@/components/ui/useToast";
import {
  useActiveAlert,
  useApproveMessage,
  useCancelMessage,
  useHealth,
  useMarkLeft,
  useNextTrip,
  usePatchMessage,
  usePendingMessage,
  useRules,
  useSnoozeAlert,
} from "@/hooks/useSafarApi";
import { api, ApiError } from "@/lib/api";
import { Footer } from "./Footer";
import { MobileTabBar } from "./MobileTabBar";
import { TopNav } from "./TopNav";

export function AppShell() {
  const { showToast } = useToast();
  const healthQuery = useHealth();
  const pendingQuery = usePendingMessage();
  const alertQuery = useActiveAlert();
  const tripQuery = useNextTrip();
  const rulesQuery = useRules();

  const markLeft = useMarkLeft();
  const snoozeAlert = useSnoozeAlert();
  const patchMessage = usePatchMessage();
  const approveMessage = useApproveMessage();
  const cancelMessage = useCancelMessage();

  const [leaveOpen, setLeaveOpen] = useState(false);
  const [lateOpen, setLateOpen] = useState(false);
  const [dismissedAlertAt, setDismissedAlertAt] = useState<string | null>(null);
  const [voiceData, setVoiceData] = useState<{ audioUrl: string | null; text: string } | null>(
    null,
  );
  const [sheetError, setSheetError] = useState<string | null>(null);

  const activeAlert = alertQuery.data;
  const pendingMessage = pendingQuery.data ?? null;
  const trip = tripQuery.data ?? null;

  useEffect(() => {
    if (!activeAlert || activeAlert.firedAt === dismissedAlertAt) return;
    if (activeAlert.type === "LEAVE_NOW") {
      setLeaveOpen(true);
      api
        .getVoiceAlert(activeAlert.tripId)
        .then(setVoiceData)
        .catch(() => setVoiceData(null));
    } else if (activeAlert.type === "LATE" && pendingMessage) {
      setLateOpen(true);
    }
  }, [activeAlert, dismissedAlertAt, pendingMessage]);

  const demoMode = healthQuery.data?.demoMode ?? false;
  const offlineBanner = healthQuery.isError;

  const handleBellClick = () => {
    if (pendingMessage) {
      setSheetError(null);
      setLateOpen(true);
    } else {
      showToast("No pending alerts right now.", "info");
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-alt text-ink-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <TopNav
        demo={demoMode}
        hasPendingAlert={Boolean(pendingMessage)}
        onBellClick={handleBellClick}
      />
      {offlineBanner && (
        <div
          role="status"
          className="bg-accent-100 border-b border-accent-500/30 px-4 py-2 text-center text-sm font-medium text-warning-600"
        >
          Can&apos;t reach SafarSaathi — retrying…
        </div>
      )}
      <main id="main-content" className="flex-1 pb-20 md:pb-12">
        <Outlet />
      </main>
      <Footer />
      <MobileTabBar />

      {trip && (
        <LeaveNowModal
          open={leaveOpen}
          onClose={() => {
            setLeaveOpen(false);
            if (activeAlert) setDismissedAlertAt(activeAlert.firedAt);
          }}
          trip={trip}
          voiceEnabled={rulesQuery.data?.voiceEnabled ?? true}
          audioUrl={voiceData?.audioUrl ?? null}
          voiceText={voiceData?.text}
          leavingPending={markLeft.isPending}
          snoozingPending={snoozeAlert.isPending}
          onLeaving={async () => {
            try {
              await markLeft.mutateAsync(trip.tripId);
              setLeaveOpen(false);
              showToast("Marked as leaving now. Safe travels.");
            } catch (err) {
              const msg = err instanceof ApiError ? err.message : "Could not update trip state.";
              showToast(msg, "error");
            }
          }}
          onSnooze={async () => {
            try {
              await snoozeAlert.mutateAsync({ tripId: trip.tripId, minutes: 5 });
              setLeaveOpen(false);
              showToast("Alert snoozed for 5 min.", "info");
            } catch (err) {
              const msg = err instanceof ApiError ? err.message : "Could not snooze alert.";
              showToast(msg, "error");
            }
          }}
        />
      )}

      <LateMessageSheet
        open={lateOpen}
        onClose={() => {
          setLateOpen(false);
          setSheetError(null);
          if (activeAlert) setDismissedAlertAt(activeAlert.firedAt);
        }}
        message={pendingMessage}
        isSubmitting={
          patchMessage.isPending || approveMessage.isPending || cancelMessage.isPending
        }
        errorText={sheetError}
        onSaveEdit={async (msgId, body) => {
          setSheetError(null);
          try {
            await patchMessage.mutateAsync({ msgId, body });
            showToast("Draft updated", "info");
          } catch (err) {
            setSheetError(err instanceof ApiError ? err.message : "Failed to save edit.");
          }
        }}
        onApprove={async (msgId, editedBody) => {
          setSheetError(null);
          try {
            if (editedBody !== undefined) {
              await patchMessage.mutateAsync({ msgId, body: editedBody });
            }
            await approveMessage.mutateAsync(msgId);
            setLateOpen(false);
            showToast("Message sent");
          } catch (err) {
            setSheetError(err instanceof ApiError ? err.message : "Failed to send message.");
          }
        }}
        onCancel={async (msgId) => {
          setSheetError(null);
          try {
            await cancelMessage.mutateAsync(msgId);
            setLateOpen(false);
            showToast("Draft cancelled. Nothing sent.", "info");
          } catch (err) {
            setSheetError(err instanceof ApiError ? err.message : "Failed to cancel draft.");
          }
        }}
      />
    </div>
  );
}
