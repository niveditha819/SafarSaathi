import { Compass } from "lucide-react";
import { useEffect } from "react";
import { Link } from "react-router-dom";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";

export default function NotFound() {
  useEffect(() => {
    document.title = "Page not found · SafarSaathi";
  }, []);

  return (
    <div>
      <HeaderHero title="Page not found" subtitle="The page you requested does not exist." />
      <div className="relative z-10 mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 mt-6 lg:-mt-12">
        <Card>
          <EmptyState
            icon={Compass}
            title="Nothing here"
            hint="Head back to your dashboard to see your next trip."
            action={
              <Link
                to="/"
                className="inline-flex h-11 items-center justify-center rounded-control bg-brand-600 px-5 text-[15px] font-medium text-white hover:bg-brand-700"
              >
                Go to Dashboard
              </Link>
            }
          />
        </Card>
      </div>
    </div>
  );
}
