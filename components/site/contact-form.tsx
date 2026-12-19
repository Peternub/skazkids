"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { sendContactRequest } from "@/app/actions/contact";
import { PrivacyPolicyLink } from "@/components/legal/privacy-policy-link";
import { contactSchema } from "@/lib/validators/contact";

type ContactActionState = {
  error?: string;
  success?: string;
};

const initialState: ContactActionState = {};

export function ContactForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [isSuccessVisible, setIsSuccessVisible] = useState(false);
  const [state, formAction, isPending] = useActionState(
    sendContactRequest,
    initialState
  );

  useEffect(() => {
    if (!state?.success) {
      return;
    }

    formRef.current?.reset();
    setIsSuccessVisible(true);

    const timer = window.setTimeout(() => {
      setIsSuccessVisible(false);
    }, 7000);

    return () => window.clearTimeout(timer);
  }, [state]);

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={(event) => {
        const form = event.currentTarget;
        const result = contactSchema.safeParse(Object.fromEntries(new FormData(form)));
        if (!result.success) {
          const issue = result.error.issues[0];
          if (issue.path[0] === "website") return;
          event.preventDefault();
          const field = form.elements.namedItem(String(issue.path[0]));
          if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
            field.setCustomValidity(issue.message);
            field.reportValidity();
            field.setCustomValidity("");
          }
        }
      }}
      autoComplete="off"
      className="rounded-lg border border-[var(--border-soft)] bg-[var(--surface-card)] p-5 sm:p-8"
      style={{ boxShadow: "var(--glow-shadow)" }}
    >
      <label hidden>
        Оставьте это поле пустым
        <input name="website" type="text" tabIndex={-1} autoComplete="off" />
      </label>
      <div className="grid gap-4">
        <label className="block">
          <span className="mb-2 block text-sm text-[var(--text-soft)]">Имя</span>
          <input
            name="name"
            maxLength={80}
            type="text"
            autoComplete="off"
            className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface-soft)] px-4 py-3 text-[var(--text-main)] outline-none transition focus:border-[var(--border-strong)]"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm text-[var(--text-soft)]">
            Как с вами связаться
          </span>
          <input
            name="contact"
            required
            maxLength={254}
            placeholder="Почта, телефон или @username в Telegram"
            type="text"
            autoComplete="off"
            className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface-soft)] px-4 py-3 text-[var(--text-main)] outline-none transition focus:border-[var(--border-strong)]"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm text-[var(--text-soft)]">Сообщение</span>
          <textarea
            name="message"
            required
            maxLength={3000}
            autoComplete="off"
            rows={6}
            className="w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface-soft)] px-4 py-3 text-[var(--text-main)] outline-none transition focus:border-[var(--border-strong)]"
          />
        </label>
      </div>

      <div className="mt-4 space-y-1">
        <p className="text-sm text-[var(--text-soft)]">Сообщение поступит в поддержку через Telegram.</p>
        <PrivacyPolicyLink />
      </div>

      {state?.error ? (
        <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
          {state.error}
        </p>
      ) : null}

      {isSuccessVisible && state?.success ? (
        <p
          role="status"
          aria-live="polite"
          className="contact-success mt-6 flex min-h-[2.75rem] w-full items-center justify-center rounded-lg bg-transparent px-4 py-3 text-center text-sm text-[var(--accent-gold)]"
        >
          {state.success}
        </p>
      ) : (
        <button
          type="submit"
          disabled={isPending}
          className="mt-6 min-h-[2.75rem] w-full rounded-lg bg-[var(--button-dark)] px-4 py-3 text-sm font-medium text-[var(--button-dark-text)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
        >
          {isPending ? "Отправляем..." : "Отправить"}
        </button>
      )}
    </form>
  );
}
