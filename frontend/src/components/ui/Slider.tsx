import { useId } from "react";

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  valueLabel: string;
  helper?: string;
  onChange: (value: number) => void;
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  valueLabel,
  helper,
  onChange,
}: SliderProps) {
  const id = useId();
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-ink-900">
          {label}
        </label>
        <span className="text-sm font-semibold tabular-nums text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full">
          {valueLabel}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 cursor-pointer accent-brand-600"
      />
      {helper && <p className="text-[13px] text-ink-500">{helper}</p>}
    </div>
  );
}
