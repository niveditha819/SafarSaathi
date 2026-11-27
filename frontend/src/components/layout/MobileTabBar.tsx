import clsx from "clsx";
import { AlertTriangle, Calendar, CreditCard, Route, SlidersHorizontal } from "lucide-react";
import { NavLink } from "react-router-dom";

const TABS = [
  { to: "/", label: "Next Trip", icon: Route },
  { to: "/alerts", label: "Alerts", icon: AlertTriangle },
  { to: "/calendar", label: "Schedule", icon: Calendar },
  { to: "/pricing", label: "Pricing", icon: CreditCard },
  { to: "/settings", label: "Rules", icon: SlidersHorizontal },
];

export function MobileTabBar() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 lg:hidden border-t border-line bg-surface-container-lowest/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-16">
        {TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              clsx(
                "flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                isActive ? "text-secondary font-semibold" : "text-on-surface-variant",
              )
            }
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
