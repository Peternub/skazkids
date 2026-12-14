"use server";

import { redirect } from "next/navigation";
import { ensureUserProfile } from "@/lib/account/ensure-profile";
import { requireUser } from "@/lib/auth/server";
import { getMagicPlan } from "@/lib/config/pricing";
import { beginCheckout, disableAutoRenewal } from "@/lib/payments/checkout";
import { areYooKassaRenewalsEnabled, getYooKassaCheckoutConfig } from "@/lib/payments/yookassa";

export type CheckoutState = { error?: string };

export async function payForPlan(code: string, _state: CheckoutState, form: FormData): Promise<CheckoutState> {
  const user = await requireUser();
  const plan = getMagicPlan(code);
  const config = getYooKassaCheckoutConfig(user.email);
  if (!plan || !config) return { error: "Оплата временно недоступна." };

  let result;
  try {
    await ensureUserProfile(user.id, user.email);
    result = await beginCheckout(user.id, plan, config, areYooKassaRenewalsEnabled() && form.get("autoRenew") === "agreed");
  } catch {
    console.error("Не удалось подготовить платёж ЮKassa");
    return { error: "Не удалось открыть оплату. Попробуйте ещё раз через минуту." };
  }
  if (result.reason === "starter_used") return { error: "Пробный сериал уже куплен с этого аккаунта." };
  if (result.reason === "offer_ended") return { error: "Срок предложения закончился. Выберите тариф из текущего списка." };
  if (result.reason === "subscription_active") return { error: "У вас уже есть действующий тариф. Следующий можно оформить после окончания оплаченного срока." };
  redirect(result.url!);
}

export async function cancelAutoRenewal() {
  const user = await requireUser();
  await disableAutoRenewal(user.id);
  redirect("/billing?notice=renewal-off");
}
