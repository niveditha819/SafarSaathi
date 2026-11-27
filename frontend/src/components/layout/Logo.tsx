import { GitFork } from "lucide-react";
import { Link } from "react-router-dom";

export function Logo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5 shrink-0">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-container text-tertiary-fixed shadow-xs">
        <GitFork className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-base font-bold tracking-tight text-on-surface">
          SafarSaathi
        </span>
        <span className="text-[11px] font-medium text-on-surface-variant mt-0.5">
          Bengaluru Commute Companion
        </span>
      </span>
    </Link>
  );
}
