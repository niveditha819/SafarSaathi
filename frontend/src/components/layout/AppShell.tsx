import clsx from "clsx";
import { MapPin } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { LateMessageSheet } from "@/components/alerts/LateMessageSheet";
import { LeaveNowModal } from "@/components/alerts/LeaveNowModal";
import { CommuteIcon, TRANSIT_NAV_ITEMS } from "@/components/layout/SidebarExtras";
import { useToast } from "@/components/ui/useToast";
import {
  useActiveAlert,
  useApproveMessage,
  useCancelMessage,
  useFastForward,
  useHealth,
  useMarkLeft,
  useNextTrip,
  usePatchMessage,
  usePendingMessage,
  useResetDemo,
  useRules,
  useSnoozeAlert,
} from "@/hooks/useSafarApi";
import { ApiError, api } from "@/lib/api";
import { Footer } from "./Footer";
import { Logo } from "./Logo";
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
  const fastForward = useFastForward();
  const resetDemo = useResetDemo();

  const [leaveOpen, setLeaveOpen] = useState(false);
  const [lateOpen, setLateOpen] = useState(false);
  const [dismissedAlertAt, setDismissedAlertAt] = useState<string | null>(null);
  const [simClockIso, setSimClockIso] = useState<string | undefined>(undefined);
  const [voiceData, setVoiceData] = useState<{ audioUrl: string | null; text: string } | null>(
    null,
  );
  const [sheetError, setSheetError] = useState<string | null>(null);

  const activeAlert = alertQuery.data;
  const pendingMessage = pendingQuery.data ?? null;
  const trip = tripQuery.data ?? null;
  const rules = rulesQuery.data;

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
  const homeLabel = rules?.homeLabel ? `${rules.homeLabel}, Bengaluru` : "JSS hostel, Bengaluru";

  const handleBellClick = () => {
    if (pendingMessage) {
      setSheetError(null);
      setLateOpen(true);
    } else {
      showToast("No pending alerts right now.", "info");
    }
  };

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-primary-container focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>

      {/* Desktop Left Sidebar matching Stitch Design */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-72 bg-surface-container-lowest border-r border-line z-50 flex-col justify-between">
        <div className="flex flex-col">
          <div className="p-5 border-b border-line/60">
            <Logo />
          </div>

          <div className="px-4 pt-4">
            <div className="p-3 rounded-lg bg-surface-container-low flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="block text-[11px] font-medium text-on-surface-variant leading-none">
                    Current Anchor
                  </span>
                  <span className="block text-xs font-semibold text-on-surface truncate mt-0.5">
                    {homeLabel}
                  </span>
                </div>
              </div>
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-on-tertiary-container animate-pulse shrink-0"
              />
            </div>
          </div>

          <div className="px-3 mt-5">
            <span className="px-3 font-mono-metric text-[11px] font-semibold uppercase tracking-wider text-outline">
              Transit Nav
            </span>
            <nav aria-label="Primary" className="mt-2 flex flex-col gap-1">
              {TRANSIT_NAV_ITEMS.map(({ to, label, icon: Icon, liveTag }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === "/"}
                  className={({ isActive }) =>
                    clsx(
                      "flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm transition-all",
                      isActive
                        ? "bg-primary-container text-on-primary font-semibold shadow-xs"
                        : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
                    )
                  }
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                  </span>
                  {liveTag && (
                    <span className="rounded bg-error-container px-1.5 py-0.5 font-mono-metric text-[10px] font-semibold text-on-error-container">
                      Live
                    </span>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>

        <div className="p-4">
          <div className="rounded-xl bg-surface-container-low p-3 space-y-1.5 border border-line/60">
            <div className="flex items-center justify-between font-mono-metric text-[10px] font-semibold">
              <span className="text-outline">TELEMETRY SYNC</span>
              <span className="text-on-tertiary-container">99.8% ACCURATE</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-on-surface-variant">
              <CommuteIcon />
              <span>Namma Metro · BMTC · Auto</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="lg:pl-72 flex min-h-screen flex-col">
        <TopNav
          demo={demoMode}
          hasPendingAlert={Boolean(pendingMessage)}
          onBellClick={handleBellClick}
          rainProb={trip?.weather.rainProb}
          precipMmH={trip?.weather.precipMmH}
          simClockIso={simClockIso ?? trip?.updatedAt}
          homeLabel={homeLabel}
          onFastForward={async (hhmm) => {
            try {
              const res = await fastForward.mutateAsync(hhmm);
              setSimClockIso(res.now);
              showToast(`Simulated clock set to ${hhmm}`, "info");
            } catch (err) {
              showToast(err instanceof ApiError ? err.message : "Fast-forward failed", "error");
            }
          }}
          onResetDemo={async () => {
            await resetDemo.mutateAsync();
            setSimClockIso(undefined);
            showToast("Demo reset to 08:40 AM", "info");
          }}
        />

        {offlineBanner && (
          <div
            role="status"
            className="bg-accent-100 border-b border-accent-500/30 px-4 py-2 text-center text-sm font-medium text-warning-600"
          >
            Can&apos;t reach SafarSaathi — retrying…
          </div>
        )}

        <main id="main-content" className="flex-1 pb-20 lg:pb-8">
          <Outlet />
        </main>
        <Footer />
        <MobileTabBar />
      </div>

      {trip && (
        <LeaveNowModal
          open={leaveOpen}
          onClose={() => {
            setLeaveOpen(false);
            if (activeAlert) setDismissedAlertAt(activeAlert.firedAt);
          }}
          trip={trip}
          voiceEnabled={rules?.voiceEnabled ?? true}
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
