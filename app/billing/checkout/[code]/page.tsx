import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckoutForm } from "@/components/billing/checkout-form";
import { PaymentPanel } from "@/components/billing/payment-panel";
import styles from "@/components/billing/payment-panel.module.css";
import { StarterOfferButton } from "@/components/billing/starter-offer-button";
import { payForPlan } from "@/app/actions/checkout";
import { getCurrentUser } from "@/lib/auth/server";
import { PUBLIC_OFFER_URL } from "@/lib/config/legal";
import { getCheckoutUrl, getMagicPlan } from "@/lib/config/pricing";
import { STARTER_OFFER } from "@/lib/config/starter-offer";
import { areYooKassaRenewalsEnabled, getYooKassaCheckoutConfig } from "@/lib/payments/yookassa";

export const dynamic = "force-dynamic";

export default async function CheckoutPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const plan = getMagicPlan(code);
  if (!plan) notFound();

  const user = await getCurrentUser();
  const config = getYooKassaCheckoutConfig(user?.email);
  const signIn = `/auth/login?next=${encodeURIComponent(getCheckoutUrl(plan.code))}`;
  const isOneTime = plan.billingPeriod === "once";
  const isStarter = plan.code === STARTER_OFFER.code;

  return (
    <PaymentPanel title={plan.model === "premium" ? `${plan.name} · Премиум` : plan.name} guest={!user}>
      <p className={styles.description}>
        {isStarter ? "Персональная сказка, в которой ваш ребёнок — главный герой." : plan.description}
      </p>
      <p className={styles.feature}>
        <span className={styles.book} aria-hidden="true" />
        {plan.features[0]}
      </p>
      <p className={styles.price}>
        <strong>{plan.priceMonthly} ₽</strong>
        <span>{isOneTime ? "Разовый платёж" : "За месяц"}</span>
      </p>
      {config?.test ? <p className={styles.notice}>Тестовая оплата без выдачи доступа к сказкам.</p> : null}
      {!user ? (
        <Link className={styles.action} href={signIn}>Войти для оформления</Link>
      ) : config ? (
        <CheckoutForm
          action={payForPlan.bind(null, plan.code)}
          renewalPrice={!isOneTime && areYooKassaRenewalsEnabled() ? plan.priceMonthly : undefined}
        />
      ) : isStarter ? (
        <StarterOfferButton />
      ) : <p className={styles.notice}>Оплата тарифа пока недоступна.</p>}
      <div className={styles.links}>
        <Link href={PUBLIC_OFFER_URL} target="_blank" rel="noopener">Публичная оферта</Link>
        <Link href={user ? "/billing#plans" : "/#pricing"}>Все тарифы</Link>
      </div>
    </PaymentPanel>
  );
}
