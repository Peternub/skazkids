"use client";

import { useActionState } from "react";
import { PrivacyPolicyLink } from "@/components/legal/privacy-policy-link";
import styles from "@/app/series/[id]/episode.module.css";

type StoryActionState = { error?: string };

type SeriesEpisodeFormProps = {
  action: (state: StoryActionState, formData: FormData) => Promise<StoryActionState>;
  childId: string;
  seriesId: string;
  hasEpisodes: boolean;
  generationKey: string;
};

const initialState: StoryActionState = {};

export function SeriesEpisodeForm({
  action,
  childId,
  seriesId,
  hasEpisodes,
  generationKey
}: SeriesEpisodeFormProps) {
  const [state, formAction, isPending] = useActionState(action, initialState);

  return (
    <form action={formAction} autoComplete="off" className={styles.form}>
      <input type="hidden" name="childId" value={childId} />
      <input type="hidden" name="seriesId" value={seriesId} />
      <input type="hidden" name="generationKey" value={generationKey} />
      <input type="hidden" name="storyMode" value="adventure" />
      <input type="hidden" name="durationMinutes" value="5" />

      <label>
        <span className={styles.formLabel}>
          <strong>Идея для серии</strong>
          <span>Необязательно</span>
        </span>
        <textarea
          name="situation"
          autoComplete="off"
          rows={3}
          maxLength={500}
          placeholder="Например, герои находят старый ключ"
        />
      </label>

      {state.error ? (
        <p role="alert" className="rounded-lg border border-red-400/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={isPending}
        className={styles.primary}
      >
        {isPending ? "Создаём серию…" : hasEpisodes ? "Создать новую серию" : "Создать первую серию"}
      </button>
      <PrivacyPolicyLink />
    </form>
  );
}
