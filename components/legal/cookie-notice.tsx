"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { COOKIE_POLICY_URL, PRIVACY_POLICY_URL } from "@/lib/config/legal";

const storageKey = "skazkids-cookie-notice";
const policyLinkClassName = "underline underline-offset-2 hover:text-[var(--logo-text)]";

export function CookieNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(localStorage.getItem(storageKey) !== "1");
    } catch {
      setVisible(true);
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // Если браузер блокирует хранилище, уведомление закроется до перезагрузки.
    }
  }

  if (!visible) return null;

  return (
    <aside
      aria-label="Уведомление о файлах cookie"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-[90] mx-auto flex max-h-[calc(100dvh-2rem)] max-w-3xl flex-col gap-3 overflow-y-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface-primary)] p-4 text-sm text-[var(--text-main)] shadow-lg sm:flex-row sm:items-center sm:justify-between sm:px-5"
    >
      <div className="space-y-2">
        <p>Используем технические cookie для входа и работы личного кабинета.</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[var(--text-soft)]">
          <Link href={PRIVACY_POLICY_URL} className={policyLinkClassName}>Политика конфиденциальности</Link>
          <Link href={COOKIE_POLICY_URL} className={policyLinkClassName}>Политика cookie</Link>
        </div>
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="min-h-11 w-full shrink-0 rounded-lg bg-[var(--button-dark)] px-4 py-2 font-semibold text-[var(--button-dark-text)] hover:opacity-90 sm:w-auto"
      >
        Понятно
      </button>
    </aside>
  );
}
