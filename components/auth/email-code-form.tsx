"use client";

import { useActionState } from "react";
import { PrivacyPolicyLink } from "@/components/legal/privacy-policy-link";

type AuthActionState = {
  error?: string;
  success?: string;
};

type EmailCodeFormProps = {
  action: (state: AuthActionState, formData: FormData) => Promise<AuthActionState>;
  mode: "request" | "update" | "login";
  email?: string;
};

const fieldClassName =
  "w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface-secondary)] px-5 py-4 text-lg text-[var(--text-main)] placeholder:text-[var(--text-muted)] outline-none focus:border-[var(--border-strong)]";

const labels = {
  request: "Отправить код",
  update: "Подтвердить и сохранить пароль",
  login: "Войти"
};

export function EmailCodeForm({ action, mode, email }: EmailCodeFormProps) {
  const [state, formAction, isPending] = useActionState(action, {});

  return (
    <form action={formAction} className="mt-8 space-y-5">
      <label className="block">
        <span className="mb-2 block font-medium text-[var(--text-main)]">Email</span>
        <input name="email" type="email" autoComplete="email" defaultValue={email} required className={fieldClassName} />
      </label>
      {mode !== "request" ? (
        <label className="block">
          <span className="mb-2 block font-medium text-[var(--text-main)]">Код из письма</span>
          <input name="code" type="text" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required className={fieldClassName} />
        </label>
      ) : null}
      {mode === "update" ? (
        <>
          <label className="block">
            <span className="mb-2 block font-medium text-[var(--text-main)]">Новый пароль</span>
            <input name="password" type="password" autoComplete="new-password" required minLength={8} className={fieldClassName} />
          </label>
          <label className="block">
            <span className="mb-2 block font-medium text-[var(--text-main)]">Повторите пароль</span>
            <input name="passwordConfirm" type="password" autoComplete="new-password" required minLength={8} className={fieldClassName} />
          </label>
        </>
      ) : null}

      {state.error ? <p className="rounded-lg bg-red-500/10 px-4 py-3 text-sm text-red-200">{state.error}</p> : null}
      {state.success ? <p className="rounded-lg bg-transparent px-4 py-3 text-sm text-[var(--accent-gold)]">{state.success}</p> : null}

      <PrivacyPolicyLink />
      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-[var(--button-dark)] px-4 py-4 font-semibold text-[var(--button-dark-text)] disabled:opacity-70"
      >
        {isPending ? "Подождите..." : labels[mode]}
      </button>
    </form>
  );
}
