import { Calendar, CheckCircle2, Home, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { useToast } from "@/components/ui/useToast";
import { BRAND } from "@/config/brand";

const STEPS = [
  { id: 1, label: "Connect calendar", icon: Calendar },
  { id: 2, label: "Set home", icon: Home },
  { id: 3, label: "Budget & modes", icon: SlidersHorizontal },
] as const;

export default function Onboarding() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [step, setStep] = useState(1);
  const [homeLabel, setHomeLabel] = useState("JSS hostel");

  useEffect(() => {
    document.title = "Onboarding · SafarSaathi";
  }, []);

  return (
    <div>
      <HeaderHero title="Meet SafarSaathi" subtitle={BRAND.tagline} />

      <div className="relative z-10 mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 mt-6 lg:-mt-12 space-y-6">
        <Card>
          <ol className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5 mb-6">
            {STEPS.map(({ id, label, icon: Icon }) => {
              const active = step === id;
              const done = step > id;
              return (
                <li key={id} className="flex items-center gap-2">
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                      done || active
                        ? "bg-brand-600 text-white"
                        : "bg-surface-alt text-ink-500 border border-line"
                    }`}
                  >
                    {done ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : id}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-900">
                    <Icon className="h-4 w-4 text-brand-600" aria-hidden="true" />
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>

          {step === 1 && (
            <div className="space-y-4">
              <Badge variant="accent">Demo mode ready</Badge>
              <h2 className="text-xl font-semibold text-ink-900">Connect Google Calendar</h2>
              <p className="text-sm text-ink-500">
                SafarSaathi reads only upcoming event titles, start times, and locations to plan
                your departure.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  variant="primary"
                  onClick={() => {
                    showToast("Demo account connected");
                    setStep(2);
                  }}
                >
                  Use demo account
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-ink-900">Set your home starting point</h2>
              <Input
                label="Home address or hostel"
                value={homeLabel}
                onChange={(e) => setHomeLabel(e.target.value)}
                helper="Used whenever location permission isn't granted."
              />
              <div className="flex justify-between pt-2">
                <Button variant="secondary" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button variant="primary" onClick={() => setStep(3)}>
                  Continue
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-ink-900">Default rules ready</h2>
              <p className="text-sm text-ink-500">
                Starting with ₹500 budget cap, 10 min buffer, Metro preferred, and rain protection
                on. You can fine-tune these anytime in Settings.
              </p>
              <div className="flex justify-between pt-2">
                <Button variant="secondary" onClick={() => setStep(2)}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  onClick={() => {
                    showToast("Setup complete");
                    navigate("/");
                  }}
                >
                  Open Dashboard
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
