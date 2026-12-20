import "server-only";

import { STARTER_OFFER } from "@/lib/config/starter-offer";
import { queryDatabase } from "@/lib/db/client";

export type SubscriptionPlanPreview = {
  code: string;
  description: string | null;
  name: string;
  price_rub: number;
  stories_limit: number;
  is_unlimited: boolean;
  billing_period: "month" | "once";
};

export type SubscriptionPreview = {
  current_period_end: string | null;
  external_subscription_id: string | null;
  started_at: string | null;
  status: string;
  renewal_enabled: boolean;
  subscription_plans?: unknown;
};

export async function getBillingOverview(userId: string) {
  const result = await queryDatabase<
    SubscriptionPreview & { stories_used: number }
  >(
    `
      select
        subscription.status,
        subscription.renewal_method_id is not null as renewal_enabled,
        subscription.started_at,
        subscription.current_period_end,
        subscription.external_subscription_id,
        jsonb_build_object(
          'code', plan.code,
          'name', plan.name,
          'description', plan.description,
          'price_rub', plan.price_rub,
          'stories_limit', plan.stories_limit,
          'is_unlimited', plan.is_unlimited,
          'billing_period', plan.billing_period
        ) as subscription_plans,
        case
          when subscription.started_at is null then 0
          else (
            select count(*)::integer
            from public.stories story
            where story.user_id = $1
              and story.created_at >= subscription.started_at
              and story.status = 'completed'
          )
        end as stories_used
      from public.subscriptions subscription
      join public.subscription_plans plan on plan.id = subscription.plan_id
      where subscription.user_id = $1
        and subscription.status = 'active'
        and plan.is_active
        and (subscription.current_period_end is null or subscription.current_period_end > now())
      order by subscription.created_at desc
      limit 1
    `,
    [userId]
  );
  const row = result.rows[0];

  if (!row) {
    return { subscription: null, storiesUsed: 0 };
  }

  const { stories_used: storiesUsed, ...subscription } = row;
  return { subscription, storiesUsed };
}

export async function getMonthlyEpisodeAccess(userId: string) {
  const { rows } = await queryDatabase<{ standard: boolean; premium: boolean }>(
    `select public.has_monthly_episode_access($1, false) as standard,
            public.has_monthly_episode_access($1, true) as premium`,
    [userId]
  );

  return rows[0] ?? { standard: false, premium: false };
}

export async function getEpisodePackBalances(userId: string) {
  const { rows } = await queryDatabase<{ standard: number; premium: number }>(
    `select episode_pack_balance as standard, premium_episode_pack_balance as premium
     from public.profiles where id = $1`,
    [userId]
  );
  return rows[0] ?? { standard: 0, premium: 0 };
}

export async function getStarterOfferRecord(userId: string) {
  const result = await queryDatabase<{ status: string; series_id: string | null }>(
    `
      select case when status = 'paid' and paid_at is null then 'pending' else status end as status, series_id
      from public.starter_offer_orders
      where user_id = $1
      limit 1
    `,
    [userId]
  );
  return result.rows[0] ?? null;
}

export async function getPaidStarterOffer(userId: string) {
  const { rows } = await queryDatabase<{
    seriesId: string | null;
    status: "paid" | "used";
    priceRub: number;
    paidAt: string;
    remaining: number;
  }>(
    `select s.id as "seriesId", o.status, o.price_rub as "priceRub", o.paid_at as "paidAt",
            case
              when o.status = 'paid' then $2::integer
              when s.id is not null then greatest(s.planned_episodes - o.completed_episodes, 0)
              else 0
            end as remaining
     from public.starter_offer_orders o
     left join public.story_series s
       on s.id = o.series_id and s.user_id = o.user_id and s.planned_episodes = $2
     where o.user_id = $1 and o.paid_at is not null and o.status in ('paid', 'used')`,
    [userId, STARTER_OFFER.episodes]
  );
  return rows[0] ?? null;
}

export async function requestStarterOfferRecord(userId: string) {
  const result = await queryDatabase<{ status: string; created: boolean }>(
    `
      with inserted as (
        insert into public.starter_offer_orders (user_id, price_rub, status)
        values ($1, $2, 'pending')
        on conflict (user_id) do nothing
        returning status
      )
      select status, true as created
      from inserted
      union all
      select status, false as created
      from public.starter_offer_orders
      where user_id = $1
        and not exists (select 1 from inserted)
      limit 1
    `,
    [userId, STARTER_OFFER.priceRub]
  );
  const record = result.rows[0];

  if (!record) {
    throw new Error("STARTER_OFFER_REQUEST_FAILED");
  }

  return record;
}
