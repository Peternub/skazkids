"use client";

import { useActionState, useId, useRef } from "react";
import { submitChildDeletion } from "@/app/actions/children";

export function ChildDeletionButton({ childId, className }: { childId: string; className: string }) {
  const [state, action, isPending] = useActionState(submitChildDeletion, {});
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => dialogRef.current?.showModal()}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7" />
        </svg>
        Удалить профиль
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="fixed inset-0 m-auto w-[90%] max-w-md rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-primary)] p-6 text-[var(--text-main)] shadow-2xl backdrop:bg-black/65"
        onCancel={(event) => {
          if (isPending) event.preventDefault();
        }}
      >
        <h2 id={titleId} className="font-display text-2xl">
          Вы точно хотите удалить профиль ребёнка?
        </h2>
        <p id={descriptionId} className="mt-3 text-sm text-[var(--text-soft)]">
          Вместе с профилем удалятся все связанные с ним сказки.
        </p>
        <form action={action} className="mt-5">
          <input type="hidden" name="childId" value={childId} />
          {state.error ? <p role="alert" className="mb-3 text-sm text-red-300">{state.error}</p> : null}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="house-secondary-button"
              disabled={isPending}
              onClick={() => dialogRef.current?.close()}
            >
              Отмена
            </button>
            <button
              type="submit"
              className="house-primary-button disabled:opacity-60"
              disabled={isPending}
            >
              {isPending ? "Отправляем заявку…" : "Да, удалить профиль"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
