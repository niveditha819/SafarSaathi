import clsx from "clsx";
import { Bell, Clock, CloudRain, Menu, RotateCcw, Sun, Zap } from "lucide-react";
import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/Badge";
import { Sheet } from "@/components/ui/Sheet";
import { formatTime } from "@/lib/format";
import { Logo } from "./Logo";
import { TRANSIT_NAV_ITEMS } from "./SidebarExtras";

export interface TopNavProps {
  demo?: boolean;
  hasPendingAlert?: boolean;
  onBellClick?: () => void;
  rainProb?: number;
  precipMmH?: number;
  simClockIso?: string;
  onFastForward?: (to: string) => void;
  onResetDemo?: () => void;
  homeLabel?: string;
}

export function TopNav({
  demo = true,
  hasPendingAlert = false,
  onBellClick,
  rainProb = 0.7,
  precipMmH = 2.0,
  simClockIso,
  onFastForward,
  onResetDemo,
  homeLabel = "JSS hostel, Bengaluru",
}: TopNavProps) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [ffMenuOpen, setFfMenuOpen] = useState(false);

  const raining = rainProb >= 0.4 && precipMmH > 0;
  const simTimeText = simClockIso ? formatTime(simClockIso) : "08:40 AM";

  return (
    <header className="sticky top-0 z-40 h-16 bg-surface/90 backdrop-blur-xl border-b border-line">
      <div className="flex h-full items-center justify-between gap-3 px-4 lg:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <div className="lg:hidden">
            <Logo />
          </div>
          <div className="hidden sm:flex items-center gap-2 rounded-full bg-surface-container-lowest border border-line px-3.5 py-1.5 text-xs">
            {raining ? (
              <CloudRain className="h-4 w-4 text-secondary shrink-0" aria-hidden="true" />
            ) : (
              <Sun className="h-4 w-4 text-accent-600 shrink-0" aria-hidden="true" />
            )}
            <span className="font-mono-metric font-semibold text-on-surface">Bengaluru · 24°C</span>
            <span className="text-outline">|</span>
            <span className="text-on-surface-variant">
              {raining ? `Light rain (${precipMmH.toFixed(1)} mm/h)` : "Clear skies"}
            </span>
          </div>
          <div className="hidden xl:flex items-center gap-1.5 rounded-full bg-surface-container-high px-3 py-1 font-mono-metric text-[11px] font-semibold text-on-secondary-container">
            <span className="h-1.5 w-1.5 rounded-full bg-secondary" aria-hidden="true" />
            <span>Purple &amp; Green Lines Normal</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {demo && (
            <div className="relative flex items-center rounded-lg bg-surface-container-lowest border border-line px-1.5 py-1">
              <div className="hidden md:flex items-center gap-1.5 px-2 text-xs">
                <Clock className="h-3.5 w-3.5 text-outline" aria-hidden="true" />
                <span className="text-on-surface-variant">Simulated:</span>
                <span className="font-mono-metric font-semibold text-on-surface">
                  {simTimeText}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setFfMenuOpen((p) => !p)}
                className="inline-flex items-center gap-1 rounded bg-surface-container-high hover:bg-surface-container-highest px-2.5 py-1 text-xs font-semibold text-on-surface transition-colors cursor-pointer"
              >
                <Zap className="h-3.5 w-3.5 text-secondary" aria-hidden="true" />
                <span>Fast-Forward</span>
              </button>
              {ffMenuOpen && (
                <div className="absolute right-0 top-11 z-50 w-56 rounded-xl border border-line bg-surface-container-lowest p-2 shadow-pop space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setFfMenuOpen(false);
                      onFastForward?.("09:05");
                    }}
                    className="w-full text-left rounded-lg px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low cursor-pointer"
                  >
                    09:05 AM · Leave Trigger
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFfMenuOpen(false);
                      onFastForward?.("09:52");
                      navigate("/alerts");
                    }}
                    className="w-full text-left rounded-lg px-3 py-2 text-xs font-medium text-on-surface hover:bg-surface-container-low cursor-pointer"
                  >
                    09:52 AM · Late Intercept
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFfMenuOpen(false);
                      onResetDemo?.();
                    }}
                    className="w-full flex items-center gap-1.5 text-left rounded-lg px-3 py-2 text-xs font-medium text-on-surface-variant hover:bg-surface-container-low cursor-pointer border-t border-line mt-1 pt-2"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset to 08:40 AM</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            aria-label={hasPendingAlert ? "View pending late message" : "Notifications"}
            onClick={onBellClick}
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low cursor-pointer"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {hasPendingAlert && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-error ring-2 ring-surface-container-lowest"
              />
            )}
          </button>

          <div className="hidden sm:flex items-center gap-2 pl-1">
            <div className="text-right leading-tight">
              <p className="text-xs font-semibold text-on-surface">Niveditha H.</p>
              <p className="text-[11px] text-outline">BIT · Team 4</p>
            </div>
            <div
              aria-label="User profile"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-primary-container text-xs font-semibold text-tertiary-fixed ring-2 ring-surface-container-high"
            >
              NH
            </div>
          </div>

          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={() => setMenuOpen(true)}
            className="flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface-container-lowest text-on-surface hover:bg-surface-container-low cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Transit Nav" side="right">
        <div className="flex flex-col gap-2">
          <div className="mb-2 rounded-lg bg-surface-container-low p-3 text-xs">
            <span className="text-on-surface-variant block">Current Anchor</span>
            <span className="font-semibold text-on-surface">{homeLabel}</span>
          </div>
          {demo && (
            <div className="mb-2">
              <Badge variant="accent">Demo mode</Badge>
            </div>
          )}
          {TRANSIT_NAV_ITEMS.map(({ to, label, icon: Icon, liveTag }) => (
            <NavLink
              key={to}
              to={to}
              end={to === "/"}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                clsx(
                  "flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary-container text-on-primary font-semibold"
                    : "text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface",
                )
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </span>
              {liveTag && (
                <span className="rounded bg-error-container px-1.5 py-0.5 font-mono-metric text-[10px] font-semibold text-on-error-container">
                  Live
                </span>
              )}
            </NavLink>
          ))}
        </div>
      </Sheet>
    </header>
  );
}
