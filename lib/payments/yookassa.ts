import { z } from "zod";

export type YooKassaConfig = { shopId: string; key: string; site: string; test: boolean };

export function getYooKassaConfig(env: Record<string, string | undefined> = process.env): YooKassaConfig | null {
  if (env.YOOKASSA_ENABLED !== "true") return null;
  const { YOOKASSA_SHOP_ID: shopId, YOOKASSA_SECRET_KEY: key, YOOKASSA_MODE: mode, BETTER_AUTH_URL: site } = env;
  if (!shopId || !/^\d+$/.test(shopId) || !key || (mode !== "test" && mode !== "live") || !site) return null;

  try {
    const url = new URL(site);
    if (url.protocol !== "https:" && !(mode === "test" && url.hostname === "127.0.0.1")) return null;
    return { shopId, key, site: url.origin, test: mode === "test" };
  } catch {
    return null;
  }
}

export function getYooKassaCheckoutConfig(
  email: string | null | undefined,
  env: Record<string, string | undefined> = process.env
): YooKassaConfig | null {
  const allowedEmail = env.YOOKASSA_CHECKOUT_EMAIL?.trim().toLowerCase();
  if (!email || (allowedEmail && email.trim().toLowerCase() !== allowedEmail)) return null;
  return getYooKassaConfig(env);
}

export const yooKassaPaymentId = z.string().uuid();
const paymentSchema = z.object({
  id: yooKassaPaymentId,
  status: z.enum(["pending", "waiting_for_capture", "succeeded", "canceled"]),
  paid: z.boolean(),
  test: z.boolean(),
  amount: z.object({ value: z.string(), currency: z.string() }),
  recipient: z.object({ account_id: z.string() }),
  metadata: z.object({ checkout_id: z.string().uuid() }),
  confirmation: z.object({ confirmation_url: z.string().url() }).optional(),
  captured_at: z.string().datetime({ offset: true }).optional(),
  payment_method: z.object({ id: z.string().min(1), saved: z.boolean() }).optional()
});

export type YooKassaPayment = z.infer<typeof paymentSchema>;
export const paymentValue = (rubles: number) => `${rubles}.00`;

export function areYooKassaRenewalsEnabled() {
  return process.env.YOOKASSA_RENEWALS_ENABLED === "true";
}

export function isExpectedPayment(payment: YooKassaPayment, config: YooKassaConfig, expected: {
  id: string; amount: number; test: boolean; providerId: string | null;
}) {
  return payment.metadata.checkout_id === expected.id && payment.recipient.account_id === config.shopId
    && payment.amount.currency === "RUB" && payment.amount.value === paymentValue(expected.amount)
    && payment.test === expected.test && payment.test === config.test
    && (expected.providerId === null || expected.providerId === payment.id)
    && (payment.status !== "succeeded" || (payment.paid && Boolean(payment.captured_at)));
}

export function getConfirmationUrl(payment: YooKassaPayment) {
  const url = payment.confirmation && new URL(payment.confirmation.confirmation_url);
  if (!url || url.protocol !== "https:" || url.username || url.password) return null;
  const allowed = ["yookassa.ru", "yoomoney.ru"].some((domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
  return allowed ? url.href : null;
}

export class YooKassaRequestError extends Error {
  constructor(readonly status: number) {
    super("Ошибка запроса к ЮKassa");
  }
}

export class YooKassaClient {
  constructor(private readonly config: YooKassaConfig, private readonly transport: typeof fetch = fetch) {}

  private async request(path: string, init?: RequestInit) {
    const headers = new Headers(init?.headers);
    headers.set("Authorization", `Basic ${Buffer.from(`${this.config.shopId}:${this.config.key}`).toString("base64")}`);
    const response = await this.transport(`https://api.yookassa.ru/v3/payments${path}`, {
      ...init, headers, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8_000)
    });
    if (!response.ok) throw new YooKassaRequestError(response.status);
    return paymentSchema.parse(await response.json());
  }

  create(input: { id: string; rubles: number; name: string; returnPath: string; saveMethod?: boolean; savedMethod?: string }) {
    return this.request("", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotence-Key": input.id },
      body: JSON.stringify({
        amount: { value: paymentValue(input.rubles), currency: "RUB" },
        capture: true,
        description: `SkazKIDS — ${input.name}`,
        metadata: { checkout_id: input.id },
        ...(input.savedMethod ? { payment_method_id: input.savedMethod } : {
          confirmation: { type: "redirect", return_url: new URL(input.returnPath, this.config.site).href },
          ...(input.saveMethod ? { save_payment_method: true } : {})
        })
      })
    });
  }

  get(id: string) {
    return this.request(`/${yooKassaPaymentId.parse(id)}`);
  }
}
