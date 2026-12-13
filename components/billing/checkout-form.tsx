"use client";

import { useActionState } from "react";
import type { CheckoutState } from "@/app/actions/checkout";
import styles from "./payment-panel.module.css";

export function CheckoutForm({ action, renewalPrice }: {
  action: (state: CheckoutState, data: FormData) => Promise<CheckoutState>;
  renewalPrice?: number;
}) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="space-y-4">
      {state.error ? <p role="alert" className="text-sm text-red-300">{state.error}</p> : null}
      {renewalPrice !== undefined && (
        <label className="flex max-w-xl items-start gap-3 text-sm text-[var(--text-soft)]">
          <input type="checkbox" name="autoRenew" value="agreed" className="mt-1 h-4 w-4 shrink-0" />
          <span>Согласен на автопродление за {renewalPrice} ₽ в месяц. Перед списанием придёт письмо. Отключить автопродление и убрать сохранённый способ оплаты можно в разделе «Тариф».</span>
        </label>
      )}
      <button type="submit" disabled={pending} className={styles.action}>
        {pending ? "Открываем оплату…" : "Перейти к оплате"}
      </button>
    </form>
  );
}
