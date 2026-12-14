import "server-only";

import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { getMagicPlan, type MagicPlan } from "@/lib/config/pricing";
import { STARTER_OFFER } from "@/lib/config/starter-offer";
import { getDatabasePool, queryDatabase } from "@/lib/db/client";
import { sendSiteEmail } from "@/lib/email/send";
import {
  getConfirmationUrl, isExpectedPayment, YooKassaClient, YooKassaRequestError,
  type YooKassaConfig, type YooKassaPayment
} from "./yookassa";

type Checkout = {
  id: string;
  user_id: string;
  product_code: string;
  amount_rub: number;
  is_test: boolean;
  status: YooKassaPayment["status"] | "failed";
  external_payment_id: string | null;
  created_at: string;
  subscription_id: string | null;
  renewal_consent_at: string | null;
  renewal_period_end: string | null;
  package_episodes: number | null;
  package_premium: boolean;
};

const checkoutColumns = `id, user_id, product_code, amount_rub, is_test, status, external_payment_id, created_at,
  subscription_id, renewal_consent_at, renewal_period_end, package_episodes, package_premium`;
const openStates = "status in ('pending', 'waiting_for_capture')";
const retryIntervalMs = 23 * 60 * 60 * 1000;

async function transaction<T>(work: (client: PoolClient) => Promise<T>) {
  const client = await getDatabasePool().connect();
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

async function reserveCheckout(userId: string, plan: MagicPlan, test: boolean, autoRenew: boolean) {
  return transaction(async (db) => {
    await db.query("select id from public.profiles where id = $1 for update", [userId]);
    const first = await db.query<Checkout>(
      `select ${checkoutColumns} from public.payments where user_id = $1 and is_test = $2 and product_code is not null and ${openStates}`,
      [userId, test]
    );
    if (first.rows[0]) return first.rows[0];
    if (plan.retired) return "offer_ended" as const;

    if (plan.code === STARTER_OFFER.code) {
      if (!test) {
        const order = await db.query<{ status: string }>(
          `insert into public.starter_offer_orders (user_id, price_rub, status) values ($1, $2, 'pending')
           on conflict (user_id) do update set status = case when starter_offer_orders.status = 'canceled' then 'pending' else starter_offer_orders.status end
           returning status`, [userId, plan.priceMonthly]
        );
        if (order.rows[0]?.status !== "pending") return "starter_used" as const;
      }
    } else if (plan.billingPeriod === "month") {
      const active = await db.query<{ active: boolean }>(
        `select exists (select from public.subscriptions where user_id = $1 and status = 'active'
          and (current_period_end is null or current_period_end > now() or
            (renewal_method_id is not null and current_period_end > now() - interval '3 days'))) as active`, [userId]
      );
      if (!test && active.rows[0]?.active) return "subscription_active" as const;
      const offered = await db.query("select id from public.subscription_plans where code = $1 and price_rub = $2 and is_active", [plan.code, plan.priceMonthly]);
      if (!offered.rowCount) throw new Error("Тариф отключён или его цена изменилась");
    }

    const id = randomUUID();
    const created = await db.query<Checkout>(
      `insert into public.payments
       (id, idempotency_key, user_id, amount_rub, product_code, is_test, renewal_consent_at, package_episodes, package_premium)
       values ($1::uuid, ($1::uuid)::text, $2, $3, $4, $5, case when $6::boolean then now() end, $7, $8) returning ${checkoutColumns}`,
      [id, userId, plan.priceMonthly, plan.code, test, autoRenew && plan.billingPeriod === "month",
        plan.packageEpisodes ?? null, Boolean(plan.packageEpisodes) && plan.model === "premium"]
    );
    return created.rows[0];
  });
}

async function activate(db: PoolClient, checkout: Checkout, paidAt: string, payment: YooKassaPayment) {
  if (checkout.product_code === STARTER_OFFER.code) {
    await db.query(
      `update public.starter_offer_orders set status = 'paid', paid_at = $2
       where user_id = $1 and status = 'pending'`, [checkout.user_id, paidAt]
    );
    return null;
  }

  if (checkout.package_episodes !== null) {
    const credited = await db.query(
      `update public.profiles
       set episode_pack_balance = episode_pack_balance + case when $3 then 0 else $2 end,
           premium_episode_pack_balance = premium_episode_pack_balance + case when $3 then $2 else 0 end
       where id = $1`,
      [checkout.user_id, checkout.package_episodes, checkout.package_premium]
    );
    if (!credited.rowCount) throw new Error("Профиль для зачисления пакета отсутствует");
    return null;
  }

  if (checkout.renewal_period_end && checkout.subscription_id) {
    const extended = await db.query(
      `update public.subscriptions set current_period_end = greatest(current_period_end, $3::timestamptz) + interval '1 month',
          renewal_notified_at = null, status = 'active'
       where id = $1 and current_period_end = $2 and user_id = $4`,
      [checkout.subscription_id, checkout.renewal_period_end, paidAt, checkout.user_id]
    );
    if (!extended.rowCount) throw new Error("Оплачиваемый период подписки изменился");
    return checkout.subscription_id;
  }

  const savedMethod = checkout.renewal_consent_at && payment.payment_method?.saved ? payment.payment_method.id : null;
  const subscription = await db.query<{ id: string }>(
    `insert into public.subscriptions (user_id, plan_id, status, started_at, current_period_end, renewal_method_id, renewal_amount_rub)
     select $1, id, 'active', $3::timestamptz, $3::timestamptz + interval '1 month', $4, $5
     from public.subscription_plans where code = $2 returning id`,
    [checkout.user_id, checkout.product_code, paidAt, savedMethod, savedMethod ? checkout.amount_rub : null]
  );
  if (!subscription.rows[0]) throw new Error("Тариф платежа отсутствует в базе");
  return subscription.rows[0].id;
}

async function recordPayment(checkoutId: string, payment: YooKassaPayment, config: YooKassaConfig) {
  return transaction(async (db) => {
    await db.query(`select p.id from public.profiles p join public.payments pay on pay.user_id = p.id
      where pay.id = $1 for update of p`, [checkoutId]);
    const result = await db.query<Checkout>(
      `select ${checkoutColumns} from public.payments where id = $1 and product_code is not null for update`, [checkoutId]
    );
    const checkout = result.rows[0];
    if (!checkout || !isExpectedPayment(payment, config, {
      id: checkout.id, amount: checkout.amount_rub, test: checkout.is_test, providerId: checkout.external_payment_id
    })) return null;

    if (!isOpen(checkout.status)) return checkout;
    const paidAt = payment.status === "succeeded" ? payment.captured_at! : null;
    const subscriptionId = paidAt && !checkout.is_test ? await activate(db, checkout, paidAt, payment) : checkout.subscription_id;
    if (payment.status === "canceled" && checkout.renewal_period_end && subscriptionId) {
      await db.query(
        `update public.subscriptions set renewal_method_id = null, renewal_amount_rub = null, renewal_notified_at = null
         where id = $1 and current_period_end = $2`, [subscriptionId, checkout.renewal_period_end]
      );
    }
    const updated = await db.query<Checkout>(
      `update public.payments set status = $2, external_payment_id = $3, paid_at = $4, subscription_id = $5
       where id = $1 returning ${checkoutColumns}`,
      [checkout.id, payment.status, payment.id, paidAt, subscriptionId]
    );
    return updated.rows[0];
  });
}

function isOpen(status: Checkout["status"]) {
  return status === "pending" || status === "waiting_for_capture";
}

export function getPaymentReturnUrl(id: string) {
  return `/billing/return/${id}`;
}

export async function beginCheckout(userId: string, plan: MagicPlan, config: YooKassaConfig, autoRenew = false) {
  const checkout = await reserveCheckout(userId, plan, config.test, autoRenew);
  if (typeof checkout === "string") return { reason: checkout };

  const returnPath = getPaymentReturnUrl(checkout.id);
  const storedPlan = getMagicPlan(checkout.product_code);
  if (checkout.product_code !== plan.code || !storedPlan || checkout.renewal_period_end) return { url: returnPath };
  const client = new YooKassaClient(config);
  let payment: YooKassaPayment;
  try {
    if (checkout.external_payment_id) {
      payment = await client.get(checkout.external_payment_id);
    } else {
      if (Date.now() - new Date(checkout.created_at).getTime() >= retryIntervalMs) return { url: returnPath };
      payment = await client.create({ id: checkout.id, rubles: checkout.amount_rub, name: storedPlan.name, returnPath,
        saveMethod: Boolean(checkout.renewal_consent_at) });
    }
  } catch (error) {
    if (!checkout.external_payment_id && error instanceof YooKassaRequestError && [401, 403, 404].includes(error.status)) {
      await queryDatabase(`update public.payments set status = 'failed' where id = $1 and external_payment_id is null and ${openStates}`, [checkout.id]);
    }
    throw error;
  }

  const recorded = await recordPayment(checkout.id, payment, config);
  if (!recorded) throw new Error("Данные платежа не совпали с заказом");
  return { url: recorded.status === "pending" ? getConfirmationUrl(payment) ?? returnPath : returnPath };
}

export async function getCheckoutStatus(id: string, userId: string, config: YooKassaConfig | null) {
  const { rows } = await queryDatabase<Checkout>(
    `select ${checkoutColumns} from public.payments where id = $1 and user_id = $2 and product_code is not null`, [id, userId]
  );
  const checkout = rows[0];
  if (!checkout) return null;
  if (!config || checkout.is_test !== config.test || !isOpen(checkout.status) || !checkout.external_payment_id) {
    return { checkout, confirmationUrl: null };
  }
  try {
    const payment = await new YooKassaClient(config).get(checkout.external_payment_id);
    const result = await recordPayment(checkout.id, payment, config);
    if (result) return { checkout: result, confirmationUrl: result.status === "pending" ? getConfirmationUrl(payment) : null };
  } catch {
    console.error("Не удалось обновить статус платежа ЮKassa");
  }
  return { checkout, confirmationUrl: null };
}

export async function acceptPaymentNotification(config: YooKassaConfig, externalId: string, checkoutId?: string) {
  const { rows } = await queryDatabase<Checkout>(
    `select ${checkoutColumns} from public.payments
     where provider = 'yookassa' and is_test = $3 and product_code is not null and ${openStates}
       and (external_payment_id = $1 or (id = $2 and external_payment_id is null))`,
    [externalId, checkoutId ?? null, config.test]
  );
  const checkout = rows[0];
  if (!checkout) return;
  const payment = await new YooKassaClient(config).get(externalId);
  if (isOpen(payment.status)) throw new Error("ЮKassa ещё не подтвердила итоговый статус платежа");
  if (!(await recordPayment(checkout.id, payment, config))) throw new Error("Данные уведомления ЮKassa не совпали с заказом");
}

export async function renewSubscription(userId: string, subscriptionId: string, config: YooKassaConfig) {
  if (config.test) return;
  const checkout = await transaction(async (db) => {
    await db.query("select id from public.profiles where id = $1 for update", [userId]);
    const subscription = (await db.query<{ current_period_end: string; code: string; renewal_amount_rub: number }>(
      `select s.current_period_end, p.code, s.renewal_amount_rub from public.subscriptions s
       join public.subscription_plans p on p.id = s.plan_id
       where s.id = $1 and s.user_id = $2 and s.status = 'active' and s.renewal_method_id is not null
         and s.current_period_end <= now() and s.current_period_end > now() - interval '3 days'
         and s.renewal_notified_at <= now() - interval '24 hours'
         and p.is_active and p.price_rub = s.renewal_amount_rub
       for update of s`, [subscriptionId, userId]
    )).rows[0];
    if (!subscription) return null;

    const existing = (await db.query<Checkout>(
      `select ${checkoutColumns} from public.payments where user_id = $1 and not is_test and product_code is not null
         and ((${openStates}) or (subscription_id = $2 and renewal_period_end = $3))`,
      [userId, subscriptionId, subscription.current_period_end]
    )).rows;
    const previous = existing.find((payment) => payment.subscription_id === subscriptionId && payment.renewal_period_end === subscription.current_period_end);
    if (previous) return isOpen(previous.status) ? previous : null;
    if (existing.length) return null;

    const id = randomUUID();
    return (await db.query<Checkout>(
      `insert into public.payments (id, idempotency_key, user_id, amount_rub, product_code, subscription_id, renewal_period_end)
       values ($1::uuid, ($1::uuid)::text, $2, $3, $4, $5, $6) returning ${checkoutColumns}`,
      [id, userId, subscription.renewal_amount_rub, subscription.code, subscriptionId, subscription.current_period_end]
    )).rows[0];
  });
  if (!checkout) return;

  const client = new YooKassaClient(config);
  const plan = getMagicPlan(checkout.product_code);
  if (!plan) throw new Error("Тариф продления отсутствует");
  let payment;
  if (checkout.external_payment_id) {
    payment = await client.get(checkout.external_payment_id);
  } else {
    if (Date.now() - new Date(checkout.created_at).getTime() >= retryIntervalMs) return;
    const outcome = await transaction(async (db) => {
      await db.query("select id from public.profiles where id = $1 for update", [userId]);
      const current = (await db.query<{ renewal_method_id: string }>(
        `select renewal_method_id from public.subscriptions
         where id = $1 and current_period_end = $2 and renewal_method_id is not null for update`,
        [subscriptionId, checkout.renewal_period_end]
      )).rows[0];
      if (!current) return { payment: null };
      const attempt = await db.query(
        `update public.payments set renewal_submitted_at = coalesce(renewal_submitted_at, now())
         where id = $1 and external_payment_id is null and ${openStates}`, [checkout.id]
      );
      if (!attempt.rowCount) return { payment: null };
      try {
        const remote = await client.create({ id: checkout.id, rubles: checkout.amount_rub, name: `${plan.name}, продление`,
          returnPath: getPaymentReturnUrl(checkout.id), savedMethod: current.renewal_method_id });
        return { payment: remote };
      } catch (error) {
        return { payment: null, error };
      }
    });
    if (outcome.error) throw outcome.error;
    payment = outcome.payment;
  }
  if (payment && !(await recordPayment(checkout.id, payment, config))) throw new Error("Данные продления не совпали с заказом");
}

export async function disableAutoRenewal(userId: string) {
  await transaction(async (db) => {
    await db.query("select id from public.profiles where id = $1 for update", [userId]);
    await db.query(
      `update public.subscriptions set renewal_method_id = null, renewal_amount_rub = null, renewal_notified_at = null
       where user_id = $1 and renewal_method_id is not null`, [userId]
    );
    await db.query(
      `update public.payments set status = 'canceled' where user_id = $1 and renewal_period_end is not null
         and renewal_submitted_at is null and external_payment_id is null and ${openStates}`, [userId]
    );
  });
}

export async function notifySubscriptionRenewal(subscriptionId: string, site: string) {
  await transaction(async (db) => {
    const renewal = (await db.query<{ email: string; name: string; amount: number; period_end: string }>(
      `select u.email, p.name, s.renewal_amount_rub as amount, s.current_period_end as period_end
       from public.subscriptions s join public.subscription_plans p on p.id = s.plan_id
       join public."user" u on u.id = s.user_id
       where s.id = $1 and s.status = 'active' and s.renewal_method_id is not null
         and s.renewal_notified_at is null and s.current_period_end > now() and s.current_period_end <= now() + interval '2 days'
         and p.is_active and p.price_rub = s.renewal_amount_rub for update of s`, [subscriptionId]
    )).rows[0];
    if (!renewal) return;
    const date = new Intl.DateTimeFormat("ru-RU", {
      dateStyle: "long", timeZone: "Europe/Moscow"
    }).format(new Date(renewal.period_end));
    const link = new URL("/billing", site);
    await sendSiteEmail(renewal.email, "SkazKIDS — скоро продлится подписка",
      `Тариф «${renewal.name}» продлится автоматически. Сумма списания — ${renewal.amount} ₽. Плановая дата — ${date}, время московское. ` +
      `Чтобы отключить автопродление и убрать сохранённый способ оплаты для будущих списаний, откройте ${link.href}.`);
    await db.query("update public.subscriptions set renewal_notified_at = clock_timestamp() where id = $1", [subscriptionId]);
  });
}
