"use client";

import { useState } from "react";
import Link from "next/link";
import { PlanCard } from "@/components/billing/plan-card";
import { MarketingPlanCard } from "@/components/site/marketing-plan-card";
import { getFeaturedPlans } from "@/lib/config/pricing";
import { PUBLIC_OFFER_URL } from "@/lib/config/legal";

type PricingTabsProps = {
  variant?: "marketing" | "billing";
};

export function PricingTabs({ variant = "marketing" }: PricingTabsProps) {
  const Card = variant === "billing" ? PlanCard : MarketingPlanCard;
  const [premium, setPremium] = useState(false);
  const plans = getFeaturedPlans(premium ? "premium" : "plus");

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-7 flex justify-center">
        <button
          type="button"
          role="switch"
          aria-checked={premium}
          aria-label="Премиум-генерация"
          onClick={() => setPremium(!premium)}
          className="inline-flex min-h-14 items-center justify-center gap-3 rounded-2xl border border-[var(--accent-gold)] bg-[var(--surface-card)] px-4 py-2 text-sm font-bold focus-visible:outline focus-visible:outline-2 sm:gap-4 sm:px-6 sm:text-base"
        >
          <span className={premium ? "text-[var(--text-soft)]" : "text-[var(--logo-text)]"}>Обычная</span>
          <span className={`relative h-8 w-14 shrink-0 rounded-full border ${premium ? "border-[#ead44b] bg-[#ead44b]" : "border-[#a79342] bg-[#2a2514]"}`} aria-hidden="true">
            <span className={`absolute left-1 top-[3px] h-6 w-6 rounded-full shadow transition-transform motion-reduce:transition-none ${premium ? "translate-x-5 bg-[#231809]" : "bg-[#ead44b]"}`} />
          </span>
          <span className={premium ? "text-[var(--logo-text)]" : "text-[var(--text-soft)]"}>Премиум</span>
        </button>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => (
          <Card key={plan.packageEpisodes ?? plan.billingPeriod} plan={plan} />
        ))}
      </div>
      <p className="mt-4 text-center text-sm text-[var(--text-soft)]">
        <Link href={PUBLIC_OFFER_URL} className="underline underline-offset-2">Публичная оферта</Link>
      </p>
    </div>
  );
}
