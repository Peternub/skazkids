import Link from "next/link";
import { redirect } from "next/navigation";
import { cancelAutoRenewal } from "@/app/actions/checkout";
import { SeriesSubscriptionNotice } from "@/components/billing/series-subscription-notice";
import { HouseSection } from "@/components/dashboard/house-section";
import { PricingTabs } from "@/components/site/pricing-tabs";
import { SERIES_CREATION_NOTICE } from "@/lib/billing/series-access";
import {
  getBillingOverview,
  type SubscriptionPlanPreview
} from "@/lib/data/billing";
import { requireUser } from "@/lib/auth/server";
import { getSeriesCreationAccess } from "@/lib/payments/series-access";

export const dynamic = "force-dynamic";

const statusLabels: Record<string, string> = {
  active: "Активен",
  canceled: "Отменён",
  expired: "Завершён",
  past_due: "Требуется оплата",
  pending: "Ожидает подключения"
};

function getPlan(relation: unknown): SubscriptionPlanPreview | null {
  const value = Array.isArray(relation) ? relation[0] : relation;

  if (!value || typeof value !== "object" || !("name" in value)) {
    return null;
  }

  return value as SubscriptionPlanPreview;
}

function formatDate(value: string | null) {
  if (!value) {
    return "Не указана";
  }

  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date(value));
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

  const { subscription, storiesUsed } = await getBillingOverview(user.id);
  const plan = getPlan(subscription?.subscription_plans);
  const usedCount = storiesUsed;
  const storiesLimit = plan?.stories_limit ?? 0;
  const usagePercent = storiesLimit > 0 ? Math.min((usedCount / storiesLimit) * 100, 100) : 0;

  return (
    <HouseSection
      room="study"
      title="Тариф и управление тарифом"
    >
      {showAccessNotice ? <SeriesSubscriptionNotice /> : null}
      {params.notice === "renewal-off" ? <p role="status" className="house-panel">Автопродление отключено. Оплаченный доступ действует до конца текущего периода.</p> : null}
      {subscription && plan ? (
        <section className="billing-current-plan" aria-labelledby="current-plan-title">
            <>
              <div className="billing-current-plan__topline">
                <div>
                  <p>Текущий тариф</p>
                  <h2 id="current-plan-title">{plan.name}</h2>
                </div>
                <span className={`billing-status billing-status--${subscription.status}`}>
                  {statusLabels[subscription.status] ?? subscription.status}
                </span>
              </div>

              <div className="billing-current-plan__price">
                <strong>{plan.price_rub.toLocaleString("ru-RU")} ₽</strong>
                <span>в месяц</span>
              </div>
              {plan.description ? <p>{plan.description}</p> : null}

              <dl className="billing-facts">
                <div>
                  <dt>Период начался</dt>
                  <dd>{formatDate(subscription.started_at)}</dd>
                </div>
                <div>
                  <dt>Доступ до</dt>
                  <dd>{formatDate(subscription.current_period_end)}</dd>
                </div>
                <div>
                  <dt>Автопродление</dt>
                  <dd>{subscription.renewal_enabled ? "Включено" : "Выключено"}</dd>
                </div>
              </dl>

              <div className="billing-usage">
                <div>
                  <span>Использование серий</span>
                  <strong>
                    {storiesLimit > 0 ? `${usedCount} из ${storiesLimit}` : `${usedCount} · без лимита`}
                  </strong>
                </div>
                <div className="billing-usage__track">
                  <span style={{ width: storiesLimit > 0 ? `${usagePercent}%` : "100%" }} />
                </div>
              </div>

              <div className="billing-current-plan__actions">
                <Link href="#plans" className="house-primary-button">Изменить тариф</Link>
                {subscription.renewal_enabled && (
                  <form action={cancelAutoRenewal}>
                    <button type="submit" className="house-secondary-button">Отключить автопродление</button>
                  </form>
                )}
              </div>
            </>
        </section>
      ) : null}

      <a href="#plans" className="billing-plan-pointer">
        <span>Выберите тариф</span>
        <svg viewBox="0 0 120 150" aria-hidden="true">
          <path d="M30 10C100 0 110 75 64 73C22 71 35 36 66 49C101 64 75 109 60 133M42 111L60 133L84 116" />
        </svg>
      </a>

      <section id="plans" className="house-panel billing-plans">
        <div className="billing-plans__heading">
          <p>Варианты</p>
          <h2>Доступные тарифы</h2>
        </div>
        <PricingTabs variant="billing" />
      </section>
    </HouseSection>
  );
}
