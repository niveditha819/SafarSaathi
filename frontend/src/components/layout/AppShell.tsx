import { Outlet } from "react-router-dom";
import { Footer } from "./Footer";
import { MobileTabBar } from "./MobileTabBar";
import { TopNav } from "./TopNav";

export interface AppShellProps {
  demo?: boolean;
  hasPendingAlert?: boolean;
  onBellClick?: () => void;
  offlineBanner?: boolean;
}

export function AppShell({
  demo = true,
  hasPendingAlert = false,
  onBellClick,
  offlineBanner = false,
}: AppShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-surface-alt text-ink-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-control focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-white"
      >
        Skip to content
      </a>
      <TopNav demo={demo} hasPendingAlert={hasPendingAlert} onBellClick={onBellClick} />
      {offlineBanner && (
        <div
          role="status"
          className="bg-accent-100 border-b border-accent-500/30 px-4 py-2 text-center text-sm font-medium text-warning-600"
        >
          Can&apos;t reach SafarSaathi — retrying…
        </div>
      )}
      <main id="main-content" className="flex-1 pb-20 md:pb-12">
        <Outlet />
      </main>
      <Footer />
      <MobileTabBar />
    </div>
  );
}
