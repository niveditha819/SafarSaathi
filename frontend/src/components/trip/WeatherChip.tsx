import { CloudRain, Sun } from "lucide-react";

export interface WeatherChipProps {
  rainProb: number;
  precipMmH: number;
}

export function WeatherChip({ rainProb, precipMmH }: WeatherChipProps) {
  const raining = rainProb >= 0.4 && precipMmH > 0;
  const pct = Math.round(rainProb * 100);
  const Icon = raining ? CloudRain : Sun;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-alt px-3 py-1 text-[13px] font-medium text-ink-700">
      <Icon
        className={raining ? "h-4 w-4 text-info-600" : "h-4 w-4 text-accent-600"}
        aria-hidden="true"
      />
      <span className="tabular-nums">{pct}% rain</span>
    </span>
  );
}
