"use client";

import { useActionState } from "react";
import type { CheckoutState } from "@/app/actions/checkout";

export function CheckoutForm({ action }: { action: (state: CheckoutState, data: FormData) => Promise<CheckoutState> }) {
  const [state, submit, pending] = useActionState(action, {});
  return (
    <form action={submit} className="space-y-4">
      {state.error ? <p role="alert" className="text-sm text-red-300">{state.error}</p> : null}
      <button type="submit" disabled={pending} className="house-primary-button disabled:opacity-60">
        {pending ? "Открываем оплату…" : "Перейти к оплате"}
      </button>
    </form>
  );
}
