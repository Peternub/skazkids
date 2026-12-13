"use client";

import { useActionState } from "react";
import styles from "./payment-panel.module.css";
import {
  requestStarterOffer,
  type StarterOfferActionState
} from "@/app/actions/starter-offer";

const initialState: StarterOfferActionState = {};

export function StarterOfferButton() {
  const [state, action, isPending] = useActionState(requestStarterOffer, initialState);

  return (
    <div className={styles.actions}>
      <form action={action}>
        <button type="submit" disabled={isPending} className={styles.action}>
          {isPending ? "Создаём заявку…" : "Оформить"}
        </button>
      </form>
      {state.error ? <p role="alert" className="text-sm text-red-300">{state.error}</p> : null}
      {state.message ? <p role="status" className={styles.notice}>{state.message}</p> : null}
    </div>
  );
}
