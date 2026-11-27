import { Building2, Check, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { HeaderHero } from "@/components/layout/HeaderHero";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useToast } from "@/components/ui/useToast";

type PlanId = "FREE" | "PRO" | "BUSINESS";

export default function Pricing() {
  const { showToast } = useToast();
  const [selectedPlan, setSelectedPlan] = useState<PlanId>("FREE");

  useEffect(() => {
    document.title = "Pricing · SafarSaathi";
  }, []);

  return (
    <div>
      <HeaderHero
        eyebrow="TRANSPARENT PRICING · TEAM 4 BIT"
        title="Plans built for daily commuters"
        subtitle="Start free with leave-now alerts and 5-mode comparison. Upgrade only if you want auto-booking and family trip sharing."
      />

      <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 mt-6 lg:-mt-12 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          <Card className="flex flex-col justify-between border-brand-200">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-semibold text-ink-900">Free</h2>
                <Badge variant={selectedPlan === "FREE" ? "brand" : "neutral"}>
                  {selectedPlan === "FREE" ? "Current plan" : "Starter"}
                </Badge>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-bold tabular-nums text-ink-900">₹0</span>
                <span className="text-sm text-ink-500">/ forever</span>
              </div>
              <p className="text-sm text-ink-500">
                For students and daily commuters checking Bengaluru traffic, metro, and cab surge.
              </p>
              <ul className="space-y-2.5 pt-2 text-sm text-ink-700">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Leave-now alerts for your next calendar event</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Compare Metro, Bus, Cab, Auto, and Bike taxi side by side</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Approval-gated running-late apology drafts</span>
                </li>
              </ul>
            </div>
            <div className="pt-6">
              <Button
                variant={selectedPlan === "FREE" ? "secondary" : "primary"}
                className="w-full"
                onClick={() => {
                  setSelectedPlan("FREE");
                  showToast("Free plan active (₹0)");
                }}
              >
                {selectedPlan === "FREE" ? "Active on Free" : "Switch to Free"}
              </Button>
            </div>
          </Card>

          <Card className="flex flex-col justify-between border-2 border-brand-600 bg-brand-50/40">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-semibold text-ink-900 flex items-center gap-1.5">
                  <Sparkles className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <span>Pro</span>
                </h2>
                <Badge variant="accent">Most popular</Badge>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-4xl font-bold tabular-nums text-ink-900">₹49</span>
                <span className="text-sm text-ink-500">/ month</span>
              </div>
              <p className="text-sm text-ink-500">
                Hands-free commute automation under your strict ₹ budget rule.
              </p>
              <ul className="space-y-2.5 pt-2 text-sm text-ink-700">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Auto-book rides strictly under your ₹ limit</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Natural ElevenLabs Monika voice alerts</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Share live trip status with family</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Screenshot OCR + live re-scoring priority</span>
                </li>
              </ul>
            </div>
            <div className="pt-6">
              <Button
                variant="primary"
                className="w-full"
                onClick={() => {
                  setSelectedPlan("PRO");
                  showToast("Pro plan preview selected (₹49/month)");
                }}
              >
                {selectedPlan === "PRO" ? "Pro preview selected" : "Choose Pro · ₹49/mo"}
              </Button>
            </div>
          </Card>

          <Card className="flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-semibold text-ink-900 flex items-center gap-1.5">
                  <Building2 className="h-5 w-5 text-brand-600" aria-hidden="true" />
                  <span>Business</span>
                </h2>
                <Badge variant="neutral">Companies</Badge>
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold text-ink-900">Per employee</span>
              </div>
              <p className="text-sm text-ink-500">
                For Bengaluru tech-park offices, HR teams, and hybrid campuses.
              </p>
              <ul className="space-y-2.5 pt-2 text-sm text-ink-700">
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Teams reach the office on time across shifts</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Commute &amp; surge-savings reports for HR admins</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                  <span>Metro &amp; shuttle adoption insights</span>
                </li>
              </ul>
            </div>
            <div className="pt-6">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  setSelectedPlan("BUSINESS");
                  showToast("Business demo inquiry noted for Team 4 BIT.", "info");
                }}
              >
                {selectedPlan === "BUSINESS" ? "Business inquiry noted" : "Contact for Business"}
              </Button>
            </div>
          </Card>
        </div>

        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
              <div>
                <h3 className="text-base font-semibold text-ink-900">
                  Our privacy &amp; safety promise
                </h3>
                <p className="text-sm text-ink-500">
                  We never sell your location data and never show ads. SafarSaathi asks before it
                  acts.
                </p>
              </div>
            </div>
            <Badge variant="brand">40+ hours saved / year</Badge>
          </div>
        </Card>
      </div>
    </div>
  );
}
