"use client";

import Link from "next/link";
import { PlanCard } from "@/components/billing/plan-card";
import { MarketingPlanCard } from "@/components/site/marketing-plan-card";
import { magicPlans } from "@/lib/config/pricing";
import { PUBLIC_OFFER_URL } from "@/lib/config/legal";

type PricingTabsProps = {
  variant?: "marketing" | "billing";
};

export function PricingTabs({ variant = "marketing" }: PricingTabsProps) {
  const Card = variant === "billing" ? PlanCard : MarketingPlanCard;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-5 md:grid-cols-3 md:gap-6">
        {magicPlans.map((plan) => (
          <Card key={plan.code} plan={plan} />
        ))}
      </div>
      <p className="mt-4 text-center text-sm text-[var(--text-soft)]">
        <Link href={PUBLIC_OFFER_URL} className="underline underline-offset-2">Публичная оферта</Link>
      </p>
    </div>
  );
}
