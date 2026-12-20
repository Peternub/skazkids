"use client";

import { useActionState, useId, useRef } from "react";
import { deleteSeriesOrEpisode } from "@/app/actions/series";

export function SeriesDeleteButton({ seriesId, episodeId, label }: {
  seriesId: string;
  episodeId?: string;
  label: string;
}) {
  const [state, action, pending] = useActionState(deleteSeriesOrEpisode.bind(null, seriesId, episodeId), {});
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const buttonText = episodeId ? "Удалить серию" : "Удалить сериал";

  return (
    <>
      <button
        type="button"
        className="rounded px-2 py-1 text-sm font-medium underline underline-offset-4 hover:text-red-500 focus-visible:outline"
        aria-label={`${buttonText} «${label}»`}
        onClick={() => dialog.current?.showModal()}
      >
        {buttonText}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="fixed inset-0 m-auto w-[90%] max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-primary)] p-6 text-[var(--text-main)] shadow-2xl backdrop:bg-black/65"
        onCancel={(event) => {
          if (pending) event.preventDefault();
        }}
      >
        <h2 id={titleId} className="font-display text-2xl">{buttonText} «{label}»?</h2>
        <p id={descriptionId} className="mt-3 text-sm text-[var(--text-soft)]">
          {episodeId ? "Серия будет удалена навсегда." : "Сериал и все его серии будут удалены навсегда."}
        </p>
        <form action={action} className="mt-5">
          {state.error && <p role="alert" className="mb-3 text-sm">{state.error}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" className="house-secondary-button" disabled={pending} onClick={() => dialog.current?.close()}>
              Отмена
            </button>
            <button type="submit" className="house-primary-button disabled:opacity-60" disabled={pending}>
              {pending ? "Удаляем…" : buttonText}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
