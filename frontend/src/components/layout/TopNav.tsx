import clsx from "clsx";
import { Bell, Menu } from "lucide-react";
import { useState } from "react";
import { NavLink } from "react-router-dom";
import { Badge } from "@/components/ui/Badge";
import { Sheet } from "@/components/ui/Sheet";
import { Logo } from "./Logo";

const NAV_ITEMS = [
  { to: "/", label: "Home" },
  { to: "/compare", label: "Compare" },
  { to: "/history", label: "History" },
  { to: "/pricing", label: "Pricing" },
  { to: "/settings", label: "Settings" },
];

export interface TopNavProps {
  demo?: boolean;
  hasPendingAlert?: boolean;
  onBellClick?: () => void;
  initials?: string;
}

export function TopNav({
  demo = true,
  hasPendingAlert = false,
  onBellClick,
  initials = "NH",
}: TopNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 h-16 bg-surface/80 backdrop-blur border-b border-line">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Logo />
          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  clsx(
                    "relative py-5 text-sm font-medium transition-colors",
                    isActive
                      ? "text-brand-700 after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5 after:bg-brand-600"
                      : "text-ink-700 hover:text-ink-900",
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {demo && (
            <Badge variant="accent" className="hidden sm:inline-flex">
              Demo mode
            </Badge>
          )}
          <button
            type="button"
            aria-label={hasPendingAlert ? "View pending late message" : "Notifications"}
            onClick={onBellClick}
            className="relative flex h-10 w-10 items-center justify-center rounded-control text-ink-700 hover:bg-surface-alt cursor-pointer"
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {hasPendingAlert && (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 h-2 w-2 rounded-full bg-accent-500 ring-2 ring-surface"
              />
            )}
          </button>
          <div
            aria-label="User profile"
            className="hidden sm:flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700"
          >
            {initials}
          </div>
          <button
            type="button"
            aria-label="Open navigation menu"
            onClick={() => setMenuOpen(true)}
            className="flex md:hidden h-10 w-10 items-center justify-center rounded-control text-ink-700 hover:bg-surface-alt cursor-pointer"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <Sheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Menu" side="right">
        <div className="flex flex-col gap-2">
          {demo && (
            <div className="mb-2">
              <Badge variant="accent">Demo mode</Badge>
            </div>
          )}
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                clsx(
                  "rounded-control px-4 py-3 text-[15px] font-medium transition-colors",
                  isActive
                    ? "bg-brand-50 text-brand-700"
                    : "text-ink-700 hover:bg-surface-alt hover:text-ink-900",
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
          <NavLink
            to="/onboarding"
            onClick={() => setMenuOpen(false)}
            className={({ isActive }) =>
              clsx(
                "rounded-control px-4 py-3 text-[15px] font-medium transition-colors",
                isActive
                  ? "bg-brand-50 text-brand-700"
                  : "text-ink-700 hover:bg-surface-alt hover:text-ink-900",
              )
            }
          >
            Setup
          </NavLink>
        </div>
      </Sheet>
    </header>
  );
}
