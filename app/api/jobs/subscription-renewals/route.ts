import { timingSafeEqual } from "node:crypto";
import { runSubscriptionRenewals } from "@/lib/payments/renewal-job";
import { areYooKassaRenewalsEnabled, getYooKassaConfig } from "@/lib/payments/yookassa";

export async function POST(request: Request) {
  const secret = process.env.BILLING_RENEWAL_JOB_KEY;
  if (!secret || secret.length < 32) return new Response(null, { status: 404 });
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    return new Response(null, { status: 404 });
  }

  const config = getYooKassaConfig();
  if (config && areYooKassaRenewalsEnabled()) await runSubscriptionRenewals(config);
  return new Response(null, { status: 204 });
}
