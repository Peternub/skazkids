"use client";

import { useActionState } from "react";
import Link from "next/link";
import { PUBLIC_OFFER_URL } from "@/lib/config/legal";
import {
  requestStarterOffer,
  type StarterOfferActionState
} from "@/app/actions/starter-offer";

const initialState: StarterOfferActionState = {};

export function StarterOfferButton() {
  const [state, action, isPending] = useActionState(requestStarterOffer, initialState);

  return (
    <div>
      <form action={action}>
        <button type="submit" disabled={isPending} className="house-primary-button w-full disabled:opacity-60">
          {isPending ? "Создаём заявку…" : "Оформить"}
        </button>
      </form>
      <p className="mt-2 text-sm text-[var(--text-soft)]">
        <Link href={PUBLIC_OFFER_URL} target="_blank" rel="noopener" className="underline underline-offset-2">
          Публичная оферта
        </Link>
      </p>
      {state.error ? <p className="mt-3 text-sm text-red-300">{state.error}</p> : null}
      {state.message ? <p className="mt-3 text-sm text-[var(--text-soft)]">{state.message}</p> : null}
    </div>
  );
}
