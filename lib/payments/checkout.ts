import "server-only";

import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { getMagicPlan, type MagicPlan } from "@/lib/config/pricing";
import { STARTER_OFFER } from "@/lib/config/starter-offer";
import { getDatabasePool, queryDatabase } from "@/lib/db/client";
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
};

const checkoutColumns = "id, user_id, product_code, amount_rub, is_test, status, external_payment_id, created_at";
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

async function reserveCheckout(userId: string, plan: MagicPlan, test: boolean) {
  return transaction(async (db) => {
    await db.query("select id from public.profiles where id = $1 for update", [userId]);
    const first = await db.query<Checkout>(
      `select ${checkoutColumns} from public.payments where user_id = $1 and is_test = $2 and product_code is not null and ${openStates}`,
      [userId, test]
    );
    if (first.rows[0]) return first.rows[0];

    if (plan.billingPeriod === "once") {
      if (!test) {
        const order = await db.query<{ status: string }>(
          `insert into public.starter_offer_orders (user_id, price_rub, status) values ($1, $2, 'pending')
           on conflict (user_id) do update set status = case when starter_offer_orders.status = 'canceled' then 'pending' else starter_offer_orders.status end
           returning status`, [userId, plan.priceMonthly]
        );
        if (order.rows[0]?.status !== "pending") return "starter_used" as const;
      }
    } else {
      const active = await db.query<{ active: boolean }>(
        `select exists (select from public.subscriptions where user_id = $1 and status = 'active'
          and (current_period_end is null or current_period_end > now())) as active`, [userId]
      );
      if (!test && active.rows[0]?.active) return "subscription_active" as const;
    }

    const id = randomUUID();
    const created = await db.query<Checkout>(
      `insert into public.payments (id, idempotency_key, user_id, amount_rub, product_code, is_test)
       values ($1::uuid, ($1::uuid)::text, $2, $3, $4, $5) returning ${checkoutColumns}`,
      [id, userId, plan.priceMonthly, plan.code, test]
    );
    return created.rows[0];
  });
}

async function activate(db: PoolClient, checkout: Checkout, paidAt: string) {
  if (checkout.product_code === STARTER_OFFER.code) {
    await db.query(
      `update public.starter_offer_orders set status = 'paid', paid_at = $2
       where user_id = $1 and status = 'pending'`, [checkout.user_id, paidAt]
    );
    return null;
  }

  const subscription = await db.query<{ id: string }>(
    `insert into public.subscriptions (user_id, plan_id, status, started_at, current_period_end)
     select $1, id, 'active', $3::timestamptz, $3::timestamptz + interval '1 month'
     from public.subscription_plans where code = $2 returning id`,
    [checkout.user_id, checkout.product_code, paidAt]
  );
  if (!subscription.rows[0]) throw new Error("Тариф платежа отсутствует в базе");
  return subscription.rows[0].id;
}

async function recordPayment(checkoutId: string, payment: YooKassaPayment, config: YooKassaConfig) {
  return transaction(async (db) => {
    const result = await db.query<Checkout>(
      `select ${checkoutColumns} from public.payments where id = $1 and product_code is not null for update`, [checkoutId]
    );
    const checkout = result.rows[0];
    if (!checkout || !isExpectedPayment(payment, config, {
      id: checkout.id, amount: checkout.amount_rub, test: checkout.is_test, providerId: checkout.external_payment_id
    })) return null;

    if (!isOpen(checkout.status)) return checkout;
    const paidAt = payment.status === "succeeded" ? payment.captured_at! : null;
    const subscriptionId = paidAt && !checkout.is_test ? await activate(db, checkout, paidAt) : null;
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

export async function beginCheckout(userId: string, plan: MagicPlan, config: YooKassaConfig) {
  const checkout = await reserveCheckout(userId, plan, config.test);
  if (typeof checkout === "string") return { reason: checkout };

  const returnPath = getPaymentReturnUrl(checkout.id);
  const storedPlan = getMagicPlan(checkout.product_code);
  if (checkout.product_code !== plan.code || !storedPlan) return { url: returnPath };
  const client = new YooKassaClient(config);
  let payment: YooKassaPayment;
  try {
    if (checkout.external_payment_id) {
      payment = await client.get(checkout.external_payment_id);
    } else {
      if (Date.now() - new Date(checkout.created_at).getTime() >= retryIntervalMs) return { url: returnPath };
      payment = await client.create({ id: checkout.id, rubles: checkout.amount_rub, name: storedPlan.name, returnPath });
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
  if (!(await recordPayment(checkout.id, payment, config))) throw new Error("Данные уведомления ЮKassa не совпали с заказом");
}
