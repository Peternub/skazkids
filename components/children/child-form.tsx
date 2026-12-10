"use client";

import { useActionState } from "react";
import Link from "next/link";
import { PrivacyPolicyLink } from "@/components/legal/privacy-policy-link";
import { CHILD_DATA_CONSENT_URL, CHILD_DATA_CONSENT_VERSION } from "@/lib/config/legal";
import type { ChildRecord } from "@/lib/types/database";

type ChildActionState = {
  error?: string;
};

type ChildFormProps = {
  action: (state: ChildActionState, formData: FormData) => Promise<ChildActionState>;
  child?: Pick<
    ChildRecord,
    "id" | "name" | "age" | "interests" | "fears" | "additional_context"
  > & {
    gender?: ChildRecord["gender"];
  };
  submitLabel?: string;
  pendingLabel?: string;
};

const initialState: ChildActionState = {};

const fieldClassName =
  "w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface-secondary)] px-4 py-3 text-base text-[var(--text-main)] placeholder:text-[var(--text-muted)] caret-[var(--text-main)] outline-none transition focus:border-[var(--border-strong)] focus:ring-4 focus:ring-[var(--accent-gold-soft)]";

export function ChildForm({
  action,
  child,
  submitLabel = "Сохранить профиль",
  pendingLabel = "Сохраняем..."
}: ChildFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);
  const genderDefaultValue = child ? child.gender ?? "" : "boy";

  return (
    <form action={formAction} autoComplete="off" className="space-y-5">
      {child ? <input type="hidden" name="childId" value={child.id} /> : null}

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">
          Имя ребёнка
        </span>
        <input
          name="name"
          type="text"
          autoComplete="off"
          required
          defaultValue={child?.name ?? ""}
          className={fieldClassName}
        />
      </label>

      <div className="grid gap-5 md:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">Возраст</span>
          <input
            name="age"
            type="number"
            autoComplete="off"
            min={1}
            max={99}
            required
            defaultValue={child?.age ?? ""}
            className={fieldClassName}
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">Пол</span>
          <select
            name="gender"
            autoComplete="off"
            required
            defaultValue={genderDefaultValue}
            className={fieldClassName}
          >
            {child && !child.gender ? (
              <option value="" disabled>Не указан</option>
            ) : null}
            <option value="boy">Мальчик</option>
            <option value="girl">Девочка</option>
          </select>
        </label>
      </div>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">
          Друзья, близкие и важные персонажи, которые будут участвовать в сериалах
        </span>
        <textarea
          name="additionalContext"
          autoComplete="off"
          rows={3}
          maxLength={800}
          defaultValue={child?.additional_context ?? ""}
          className={fieldClassName}
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">
          Что ребёнок любит
        </span>
        <textarea
          name="interests"
          autoComplete="off"
          rows={3}
          maxLength={500}
          defaultValue={child?.interests ?? ""}
          className={fieldClassName}
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">
          Страхи или сложные ситуации
          <span className="ml-2 font-normal text-[var(--text-muted)]">необязательно</span>
        </span>
        <textarea
          name="fears"
          autoComplete="off"
          rows={3}
          maxLength={500}
          defaultValue={child?.fears ?? ""}
          className={fieldClassName}
        />
      </label>

      <PrivacyPolicyLink />
      {!child ? (
        <fieldset className="space-y-3 rounded-lg border border-[var(--border-soft)] p-4 text-sm text-[var(--text-main)]">
          <legend className="px-2 font-medium">Подтверждения для создания профиля</legend>
          <label className="flex items-start gap-3">
            <input name="legalRepresentative" type="checkbox" value="confirmed" required className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-gold)]" />
            <span>Подтверждаю, что являюсь родителем или иным законным представителем ребёнка и отвечаю за достоверность этого подтверждения.</span>
          </label>
          <label className="flex items-start gap-3">
            <input name="childDataConsent" type="checkbox" value={CHILD_DATA_CONSENT_VERSION} required className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent-gold)]" />
            <span>Даю согласие на обработку персональных данных ребёнка для создания профиля и персональных сказок.</span>
          </label>
          <Link href={CHILD_DATA_CONSENT_URL} target="_blank" rel="noopener" className="inline-block underline underline-offset-2">
            Текст согласия на обработку данных ребёнка
          </Link>
        </fieldset>
      ) : null}

      {state.error ? (
        <p className="rounded-lg border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-[var(--button-dark)] px-4 py-3 text-sm font-medium text-[var(--button-dark-text)] transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isPending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}
