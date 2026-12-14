import Link from "next/link";
import { PlanCard } from "@/components/billing/plan-card";
import { MarketingPlanCard } from "@/components/site/marketing-plan-card";
import { additionalPlans, featuredPlans, getCheckoutUrl } from "@/lib/config/pricing";
import { PUBLIC_OFFER_URL } from "@/lib/config/legal";

type PricingTabsProps = {
  variant?: "marketing" | "billing";
};

export function PricingTabs({ variant = "marketing" }: PricingTabsProps) {
  const Card = variant === "billing" ? PlanCard : MarketingPlanCard;

  return (
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-5 md:grid-cols-3 md:gap-6">
        {featuredPlans.map((plan) => (
          <Card key={plan.code} plan={plan} />
        ))}
      </div>
      <details className="group mt-7 rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-card)] px-4 sm:px-6">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold text-[var(--logo-text)] focus-visible:outline focus-visible:outline-2 [&::-webkit-details-marker]:hidden">
          <span className="group-open:hidden">Показать больше тарифов</span>
          <span className="hidden group-open:inline">Скрыть дополнительные тарифы</span>
          <span className="size-2.5 shrink-0 rotate-45 border-b-2 border-r-2 transition-transform group-open:rotate-[225deg]" aria-hidden="true" />
        </summary>
        <ul className="grid gap-3 border-t border-[var(--border-soft)] py-4 sm:grid-cols-2 lg:grid-cols-3">
          {additionalPlans.map((plan) => (
            <li key={plan.code}>
              <Link
                href={getCheckoutUrl(plan.code)}
                className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--surface-secondary)] px-4 py-3 text-[var(--text-main)] hover:border-[var(--accent-gold)] focus-visible:outline focus-visible:outline-2"
                aria-label={`Оформить ${plan.name} за ${plan.priceMonthly} рублей`}
              >
                <span>{plan.name}</span>
                <strong className="whitespace-nowrap text-[var(--logo-text)]">{plan.priceMonthly} ₽</strong>
              </Link>
            </li>
          ))}
        </ul>
      </details>
      <p className="mt-4 text-center text-sm text-[var(--text-soft)]">
        <Link href={PUBLIC_OFFER_URL} className="underline underline-offset-2">Публичная оферта</Link>
      </p>
    </div>
  );
}
