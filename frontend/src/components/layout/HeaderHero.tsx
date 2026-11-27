import clsx from "clsx";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { BRAND } from "@/config/brand";

export interface HeaderHeroProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  size?: "md" | "lg";
}

export function HeaderHero({
  eyebrow,
  title,
  subtitle,
  actions,
  size = "md",
}: HeaderHeroProps) {
  const [imageReady, setImageReady] = useState(false);

  useEffect(() => {
    let active = true;
    setImageReady(false);
    const img = new Image();
    img.onload = () => {
      if (active) setImageReady(true);
    };
    img.onerror = () => {
      if (active) setImageReady(false);
    };
    img.src = BRAND.headerImage;
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      aria-label={title}
      className={clsx(
        "relative w-full overflow-hidden bg-gradient-to-br from-brand-900 via-brand-700 to-brand-500 text-white",
        size === "lg" ? "min-h-[280px] md:min-h-[380px]" : "min-h-[280px] md:min-h-[340px]",
      )}
    >
      {/* Subtle route-line pattern always rendered on the fallback gradient */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-10"
        viewBox="0 0 1200 400"
        preserveAspectRatio="none"
      >
        <path
          d="M-40 310 C 220 280, 360 120, 620 170 C 860 215, 980 95, 1240 60"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray="10 10"
        />
        <path
          d="M-20 370 C 280 340, 480 210, 760 250 C 980 280, 1080 180, 1240 150"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle cx="620" cy="170" r="8" fill="currentColor" />
        <circle cx="980" cy="115" r="6" fill="currentColor" />
      </svg>

      {imageReady && (
        <img
          src={BRAND.headerImage}
          alt={BRAND.headerImageAlt}
          width={2400}
          height={1000}
          loading="eager"
          {...({ fetchpriority: "high" } as Record<string, string>)}
          style={{ objectPosition: BRAND.headerFocalPoint }}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-200 opacity-100"
        />
      )}

      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-ink-900/75 via-ink-900/45 to-ink-900/10"
      />

      <div className="relative z-10 mx-auto flex max-w-6xl flex-col justify-center px-4 py-10 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        {eyebrow && (
          <p className="mb-2 text-[13px] font-medium uppercase tracking-wide text-brand-100">
            {eyebrow}
          </p>
        )}
        <h1 className="text-[30px] leading-[38px] md:text-[40px] md:leading-[48px] font-bold tracking-tight text-white max-w-2xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-2.5 max-w-[56ch] text-[15px] leading-6 text-white/85">{subtitle}</p>
        )}
        {actions && <div className="mt-5 flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    </section>
  );
}
