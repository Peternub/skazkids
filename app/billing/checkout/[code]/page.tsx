import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/billing/checkout-form";
import { StarterOfferButton } from "@/components/billing/starter-offer-button";
import { HouseSection } from "@/components/dashboard/house-section";
import { payForPlan } from "@/app/actions/checkout";
import { getCurrentUser } from "@/lib/auth/server";
import { PUBLIC_OFFER_URL } from "@/lib/config/legal";
import { getCheckoutUrl, getMagicPlan } from "@/lib/config/pricing";
import { areYooKassaRenewalsEnabled, getYooKassaCheckoutConfig } from "@/lib/payments/yookassa";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const plan = getMagicPlan(code);
  if (!plan) notFound();

  const user = await getCurrentUser();
  const config = getYooKassaCheckoutConfig(user?.email);
  const signIn = `/auth/login?next=${encodeURIComponent(getCheckoutUrl(plan.code))}`;

  return (
    <HouseSection room="study" title={plan.name}>
      <section className="house-panel space-y-5">
        <p>{plan.description}</p>
        <p className="text-3xl font-semibold">{plan.priceMonthly} ₽ {plan.billingPeriod === "once" ? "один раз" : "за месяц"}</p>
        {config?.test ? <p>Тестовая оплата. Доступ к сказкам при тестовой покупке не меняется.</p> : null}
        {!user ? (
          <Link className="house-primary-button" href={signIn}>Войти для оформления</Link>
        ) : config ? (
          <CheckoutForm action={payForPlan.bind(null, plan.code)}
            renewalPrice={plan.billingPeriod === "month" && areYooKassaRenewalsEnabled() ? plan.priceMonthly : undefined}
          />
        ) : plan.billingPeriod === "once" ? (
          <StarterOfferButton />
        ) : <p>Оплата тарифа пока недоступна.</p>}
        {(config || !user || plan.billingPeriod === "month") && (
          <Link className="block text-sm underline" href={PUBLIC_OFFER_URL} target="_blank" rel="noopener">Публичная оферта</Link>
        )}
        <Link className="block text-sm underline" href="/billing#plans">Все тарифы</Link>
      </section>
    </HouseSection>
  );
}
