import "server-only";

import { queryDatabase } from "@/lib/db/client";
import { notifySubscriptionRenewal, renewSubscription } from "./checkout";
import type { YooKassaConfig } from "./yookassa";

export async function runSubscriptionRenewals(config: YooKassaConfig) {
  if (config.test) return;
  const { rows } = await queryDatabase<{ id: string; user_id: string; notice: boolean }>(
    `select s.id, s.user_id, s.renewal_notified_at is null as notice
     from public.subscriptions s join public.subscription_plans p on p.id = s.plan_id
     where s.status = 'active' and s.renewal_method_id is not null and p.is_active and p.price_rub = s.renewal_amount_rub
       and s.current_period_end > now() - interval '3 days'
       and ((s.renewal_notified_at is null and s.current_period_end > now() and s.current_period_end <= now() + interval '2 days') or
            (s.renewal_notified_at <= now() - interval '24 hours' and s.current_period_end <= now()))
     order by s.current_period_end, s.id limit 8`
  );
  let failures = 0;
  for (const subscription of rows) {
    try {
      if (subscription.notice) await notifySubscriptionRenewal(subscription.id, config.site);
      else await renewSubscription(subscription.user_id, subscription.id, config);
    } catch {
      failures += 1;
    }
  }
  if (failures) console.error(`SkazKIDS: ошибок продления или отправки напоминаний: ${failures}`);
}
