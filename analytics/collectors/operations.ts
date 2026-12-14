import type { QueryExecutor } from "./product";

export type OperationKind = "registration" | "child" | "series" | "story" | "order" | "paid_order" | "subscription" | "payment";

export type Operation = {
  kind: OperationKind;
  happened_at: Date;
  account: string;
  detail: string | null;
  amount: number | null;
};

const OPERATIONS_SQL = `
with period as (
  select $1::timestamptz as since, $2::timestamptz as until
), events as (
  select 'registration' as kind, u."createdAt" as happened_at, u.id as user_id,
    case when not u."emailVerified" then 'почта не подтверждена' end as detail, null::integer as amount
  from public."user" u cross join period p
  where u."createdAt" >= p.since and u."createdAt" < p.until

  union all
  select 'child', c.created_at, c.user_id, null, null
  from public.children c cross join period p
  where c.created_at >= p.since and c.created_at < p.until

  union all
  select 'series', s.created_at, s.user_id, null, null
  from public.story_series s cross join period p
  where s.created_at >= p.since and s.created_at < p.until

  union all
  select 'story', e.created_at, e.user_id, s.episode_number::text, null
  from public.usage_events e cross join period p
  left join public.stories s on s.id = e.story_id
  where e.event_type = 'series_episode_created' and e.created_at >= p.since and e.created_at < p.until

  union all
  select 'order', o.created_at, o.user_id, null, o.price_rub
  from public.starter_offer_orders o cross join period p
  where o.created_at >= p.since and o.created_at < p.until

  union all
  select 'paid_order', o.paid_at, o.user_id, null, o.price_rub
  from public.starter_offer_orders o cross join period p
  where o.status in ('paid', 'used') and o.paid_at >= p.since and o.paid_at < p.until

  union all
  select 'subscription', s.started_at, s.user_id, plan.name, null
  from public.subscriptions s join public.subscription_plans plan on plan.id = s.plan_id
  cross join period p
  where s.started_at >= p.since and s.started_at < p.until

  union all
  select 'payment', pay.paid_at, pay.user_id,
    coalesce(plan.name, case
      when pay.product_code = 'starter-series-3' then 'Пробный сериал'
      when pay.package_episodes is not null then
        case when pay.package_premium then 'Пакет премиум-серий (' else 'Пакет серий (' end || pay.package_episodes || ')'
      else 'Разовый платёж'
    end), pay.amount_rub
  from public.payments pay
  left join public.subscriptions s on s.id = pay.subscription_id
  left join public.subscription_plans plan on plan.id = s.plan_id
  cross join period p
  where pay.status = 'succeeded' and not pay.is_test and pay.currency = 'RUB' and pay.paid_at >= p.since and pay.paid_at < p.until
)
select events.kind, events.happened_at, events.detail, events.amount,
  concat('#', left(events.user_id::text, 8),
    case when u.email is not null then ' · ' || left(split_part(u.email, '@', 1), 2) || '…@' || split_part(u.email, '@', 2) end
  ) as account
from events left join public."user" u on u.id = events.user_id
order by events.happened_at, events.kind, events.user_id, events.detail, events.amount
`;

const GENERATION_TOTALS_SQL = `
select count(*) filter (where status = 'failed')::integer as failed,
  sum(estimated_cost_usd) as cost_usd,
  count(*) filter (where estimated_cost_usd is null)::integer as unknown_cost
from public.analytics_generation_events
where occurred_at >= $1::timestamptz and occurred_at < $2::timestamptz
`;

export async function collectOperations(query: QueryExecutor, period: { from: string; to: string }) {
  const bounds = [period.from, period.to];
  const [operations, generationTotals] = await Promise.all([
    query<Operation>(OPERATIONS_SQL, bounds),
    query<{ failed: number; cost_usd: string | null; unknown_cost: number }>(GENERATION_TOTALS_SQL, bounds)
  ]);
  return { operations: operations.rows, generation: generationTotals.rows[0] };
}
