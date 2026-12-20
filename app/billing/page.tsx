import Link from "next/link";
import { redirect } from "next/navigation";
import { cancelAutoRenewal } from "@/app/actions/checkout";
import { SeriesSubscriptionNotice } from "@/components/billing/series-subscription-notice";
import { StarterOfferSummary } from "@/components/billing/starter-offer-summary";
import { PricingTabs } from "@/components/site/pricing-tabs";
import { SERIES_CREATION_NOTICE } from "@/lib/billing/series-access";
import {
  getBillingOverview,
  getEpisodePackBalances,
  getPaidStarterOffer,
  type SubscriptionPlanPreview
} from "@/lib/data/billing";
import { requireUser } from "@/lib/auth/server";
import { getSeriesCreationAccess } from "@/lib/payments/series-access";
import styles from "./billing.module.css";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  active: "Активен",
  canceled: "Отменён",
  expired: "Завершён",
  past_due: "Требуется оплата",
  pending: "Ожидает подключения"
};

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Moscow"
});

const seriesCountLabels: Record<string, string> = {
  one: "серия создана",
  few: "серии создано",
  many: "серий создано",
  other: "серий создано"
};
const pluralRules = new Intl.PluralRules("ru-RU");

function getPlan(relation: unknown): SubscriptionPlanPreview | null {
  const value = Array.isArray(relation) ? relation[0] : relation;

  if (!value || typeof value !== "object" || !("name" in value)) {
    return null;
  }

  return value as SubscriptionPlanPreview;
}

type BillingPageProps = {
  searchParams: Promise<{ notice?: string }>;
};

export default async function BillingPage({ searchParams }: BillingPageProps) {
  const params = await searchParams;
  const user = await requireUser();
  const showAccessNotice = params.notice === SERIES_CREATION_NOTICE;
  if (showAccessNotice && (await getSeriesCreationAccess(user.id)).allowed) {
    redirect("/series/new");
  }

  const [{ subscription, storiesUsed }, balances, starterOffer] = await Promise.all([
    getBillingOverview(user.id),
    getEpisodePackBalances(user.id),
    getPaidStarterOffer(user.id)
  ]);
  const plan = getPlan(subscription?.subscription_plans);
  const hasBalance = balances.standard > 0 || balances.premium > 0;
  const hasPlan = Boolean(subscription && plan) || hasBalance || starterOffer !== null;
  const isUnlimited = plan ? plan.is_unlimited || plan.stories_limit <= 0 : false;
  const countLabel = seriesCountLabels[pluralRules.select(storiesUsed)] ?? seriesCountLabels.other;

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <header className={styles.heading}>
          <Link href="/dashboard" className={styles.back}>
            <span aria-hidden="true">←</span> Вернуться в дом
          </Link>
          <h1>{(subscription && plan) || starterOffer ? "Мой тариф" : hasBalance ? "Тарифы и пакеты" : "Доступные тарифы"}</h1>
        </header>

        {showAccessNotice && <SeriesSubscriptionNotice />}
        {subscription && params.notice === "renewal-off" && (
          <p role="status" className={styles.notice}>Автопродление отключено. Оплаченный доступ действует до конца текущего периода.</p>
        )}

        {subscription && plan ? (
          <div className={styles.overview}>
            <section className={`${styles.card} ${styles.plan}`} aria-labelledby="current-plan-title">
              <div className={styles.planHeading}>
                <h2 id="current-plan-title">{plan.name}</h2>
                <span className={styles.status} data-status={subscription.status}>
                  {statusLabels[subscription.status] ?? "Статус уточняется"}
                </span>
              </div>

              <p className={styles.price}>
                <strong>{plan.price_rub.toLocaleString("ru-RU")} ₽</strong>
                <span>{plan.billing_period === "once" ? "один раз" : "в месяц"}</span>
              </p>
              {plan.description && <p className={styles.description}>{plan.description}</p>}

              <dl className={styles.facts}>
                <div>
                  <dt>Подключён</dt>
                  <dd>{subscription.started_at ? dateFormat.format(new Date(subscription.started_at)) : "Дата не указана"}</dd>
                </div>
                <div>
                  <dt>Срок доступа</dt>
                  <dd>{subscription.current_period_end
                    ? <>До {dateFormat.format(new Date(subscription.current_period_end))}</>
                    : subscription.status === "active" ? "Бессрочно" : "Срок не указан"}</dd>
                </div>
                <div>
                  <dt>Автопродление</dt>
                  <dd>{subscription.renewal_enabled ? "Включено" : "Выключено"}</dd>
                </div>
              </dl>

              <div className={styles.actions}>
                <Link href="#plans" className={styles.primary}>Изменить тариф</Link>
                {subscription.renewal_enabled && (
                  <form action={cancelAutoRenewal}>
                    <button type="submit" className={styles.secondary}>Отключить автопродление</button>
                  </form>
                )}
              </div>
            </section>

            <section className={`${styles.card} ${styles.usage}`} aria-labelledby="usage-title">
              <h2 id="usage-title">Использование серий</h2>
              <p className={styles.count}>
                <strong>{storiesUsed.toLocaleString("ru-RU")}</strong>
                <span>{countLabel}</span>
              </p>
              {isUnlimited ? (
                <p className={styles.unlimited}>
                  <span aria-hidden="true">∞</span> Без лимита
                </p>
              ) : (
                <div className={styles.limited}>
                  <p>Лимит тарифа — {plan.stories_limit.toLocaleString("ru-RU")}</p>
                  <progress value={Math.min(storiesUsed, plan.stories_limit)} max={plan.stories_limit} aria-label="Использование лимита серий" />
                </div>
              )}
            </section>
          </div>
        ) : null}

        {starterOffer && (
          <div className={subscription && plan ? "mt-5" : undefined}>
            <StarterOfferSummary offer={starterOffer} paidDate={dateFormat.format(new Date(starterOffer.paidAt))} />
          </div>
        )}

        {hasBalance && (
          <section className={`${styles.card} ${styles.empty} mt-5`} aria-labelledby="episode-pack-title">
            <h2 id="episode-pack-title">Остаток купленных серий</h2>
            <p className={styles.description}>
              Обычные серии — <strong>{balances.standard.toLocaleString("ru-RU")}</strong>
              {" · "}Премиум-серии — <strong>{balances.premium.toLocaleString("ru-RU")}</strong>
            </p>
            <Link href="#plans" className={styles.primary}>Купить серии</Link>
          </section>
        )}

        <section id="plans" className={hasPlan ? styles.plans : "scroll-mt-28"} aria-label="Доступные тарифы">
          {hasPlan && <h2>Доступные тарифы</h2>}
          <PricingTabs variant="billing" />
        </section>
      </div>
    </main>
  );
}
