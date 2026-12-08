"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

type NoticeDialogProps = {
  title: string;
  children?: ReactNode;
};

export function NoticeDialog({ title, children }: NoticeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed inset-0 z-[100] m-auto w-[90%] max-w-xl rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-primary)] p-6 text-center shadow-2xl backdrop:bg-black/65 sm:p-8"
    >
      <button
        type="button"
        aria-label="Закрыть уведомление"
        onClick={() => dialogRef.current?.close()}
        className="absolute right-4 top-3 flex h-10 w-10 items-center justify-center rounded-full text-3xl leading-none text-[var(--text-soft)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--text-main)]"
      >
        ×
      </button>

      <h2 id={titleId} className="pr-8 font-display text-2xl text-[var(--text-main)] sm:text-3xl">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
