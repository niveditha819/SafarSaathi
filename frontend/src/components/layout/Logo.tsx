import { Navigation2 } from "lucide-react";
import { Link } from "react-router-dom";

export function Logo() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5 shrink-0">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-600 text-white">
        <Navigation2 className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="text-[20px] font-bold tracking-tight leading-none">
        <span className="text-ink-900">Safar</span>
        <span className="text-brand-600">Saathi</span>
      </span>
    </Link>
  );
}
