import clsx from "clsx";
import { Bike, Bus, Car, CarTaxiFront, TrainFront } from "lucide-react";
import { modeLabel } from "@/lib/format";
import type { Mode } from "@/lib/types";

const MODE_CONFIG = {
  METRO: { icon: TrainFront, classes: "bg-mode-metro/12 text-mode-metro" },
  BUS: { icon: Bus, classes: "bg-mode-bus/12 text-mode-bus" },
  CAB: { icon: CarTaxiFront, classes: "bg-mode-cab/12 text-mode-cab" },
  AUTO: { icon: Car, classes: "bg-mode-auto/12 text-mode-auto" },
  BIKE_TAXI: { icon: Bike, classes: "bg-mode-bike/12 text-mode-bike" },
} as const;

export interface ModeIconProps {
  mode: Mode;
  size?: "sm" | "md" | "lg";
}

const TILE_SIZES = {
  sm: "h-8 w-8 rounded-lg",
  md: "h-10 w-10 rounded-xl",
  lg: "h-12 w-12 rounded-xl",
} as const;

const ICON_SIZES = {
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
} as const;

export function ModeIcon({ mode, size = "md" }: ModeIconProps) {
  const { icon: Icon, classes } = MODE_CONFIG[mode];
  return (
    <span
      role="img"
      aria-label={modeLabel(mode)}
      className={clsx(
        "inline-flex shrink-0 items-center justify-center",
        TILE_SIZES[size],
        classes,
      )}
    >
      <Icon className={ICON_SIZES[size]} aria-hidden="true" />
    </span>
  );
}
