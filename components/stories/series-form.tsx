"use client";

import { useActionState, useState } from "react";
import { PrivacyPolicyLink } from "@/components/legal/privacy-policy-link";
import type { ChildRecord } from "@/lib/types/database";

type SeriesActionState = { error?: string };

type SeriesFormProps = {
  action: (state: SeriesActionState, formData: FormData) => Promise<SeriesActionState>;
  childrenItems: ChildRecord[];
  creationKey: string;
  generationKey: string;
  starterOfferReady?: boolean;
  allowsStandard: boolean;
  allowsPremium: boolean;
};

const initialState: SeriesActionState = {};
const fieldClassName =
  "w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface-secondary)] px-4 py-3 text-base text-[var(--text-main)] placeholder:text-[var(--text-muted)] outline-none transition focus:border-[var(--border-strong)] focus:ring-4 focus:ring-[var(--accent-gold-soft)]";
const episodeOptions = Array.from({ length: 9 }, (_, index) => index + 8);
type GenerationMode = "trial" | "plus" | "premium";

export function SeriesForm({
  action,
  childrenItems,
  creationKey,
  generationKey,
  starterOfferReady = false,
  allowsStandard,
  allowsPremium
}: SeriesFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);
  const [mode, setMode] = useState<GenerationMode>(allowsPremium ? "premium" : allowsStandard ? "plus" : "trial");

  return (
    <form action={formAction} autoComplete="off" className="space-y-5">
      <input type="hidden" name="creationKey" value={creationKey} />
      <input type="hidden" name="generationKey" value={generationKey} />
      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">Для кого сериал</span>
        <select name="childId" defaultValue={childrenItems[0]?.id} className={fieldClassName}>
          {childrenItems.map((child) => (
            <option key={child.id} value={child.id}>
              {child.name}, {child.age} лет
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">Название сериала</span>
        <input name="title" autoComplete="off" required maxLength={120} className={fieldClassName} />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">Генерация</span>
        <select name="generationMode" value={mode} onChange={(event) => setMode(event.target.value as GenerationMode)} className={fieldClassName}>
          {allowsStandard && <option value="plus">Обычная</option>}
          {allowsPremium && <option value="premium">Премиум</option>}
          {starterOfferReady && <option value="trial">Пробный сериал</option>}
        </select>
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">Количество серий</span>
        <select key={mode === "trial" ? "trial" : "paid"} name="plannedEpisodes" defaultValue={mode === "trial" ? "3" : "8"} className={fieldClassName}>
          <option value="3">3 серии</option>
          {mode !== "trial" && episodeOptions.map((count) => (
            <option key={count} value={count}>
              {count} серий
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">Главная идея</span>
        <textarea
          name="premise"
          autoComplete="off"
          required
          rows={3}
          maxLength={600}
          className={fieldClassName}
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">Места и атмосфера</span>
        <textarea
          name="setting"
          autoComplete="off"
          rows={2}
          maxLength={220}
          className={fieldClassName}
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">Постоянные герои</span>
        <textarea
          name="mainCharacters"
          autoComplete="off"
          rows={2}
          maxLength={400}
          className={fieldClassName}
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium text-[var(--text-main)]">Дополнительные пожелания (не обязательно)</span>
        <textarea
          name="additionalWishes"
          autoComplete="off"
          rows={2}
          maxLength={400}
          className={fieldClassName}
        />
      </label>

      {state.error ? (
        <p className="rounded-lg border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {state.error}
        </p>
      ) : null}

      <PrivacyPolicyLink />
      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-lg bg-[var(--button-dark)] px-4 py-4 font-semibold text-[var(--button-dark-text)] disabled:opacity-70"
      >
        {isPending ? "Создаем сериал..." : "Создать сериал и перейти к первой серии"}
      </button>
    </form>
  );
}
