import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  CreditCard,
  Route,
  SlidersHorizontal,
  TrainFront,
} from "lucide-react";

export const TRANSIT_NAV_ITEMS = [
  { to: "/", label: "Next Trip", icon: Route, liveTag: false },
  { to: "/alerts", label: "Live Alert & Late Flow", icon: AlertTriangle, liveTag: true },
  { to: "/calendar", label: "Calendar & Schedule", icon: Calendar, liveTag: false },
  { to: "/compare", label: "Compare & App Fares", icon: ArrowLeftRight, liveTag: false },
  { to: "/settings", label: "Rules & Preferences", icon: SlidersHorizontal, liveTag: false },
  { to: "/pricing", label: "Plans & Pricing", icon: CreditCard, liveTag: false },
] as const;

export function CommuteIcon() {
  return <TrainFront className="h-3.5 w-3.5 text-secondary shrink-0" aria-hidden="true" />;
}
