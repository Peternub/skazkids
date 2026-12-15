"use client";

import { useActionState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

type GenerationRecoveryProps = {
  action: (
    state: { error?: string },
    formData: FormData
  ) => Promise<{ error?: string }>;
  isGenerating: boolean;
  storyId: string;
  status: string;
};

export function GenerationRecovery({
  action,
  isGenerating,
  storyId,
  status
}: GenerationRecoveryProps) {
  const [state, formAction, isPending] = useActionState(action, {});
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();

  useEffect(() => {
    if (!isGenerating || isRefreshing) return;
    const timer = window.setTimeout(() => {
      startRefresh(() => router.refresh());
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [isGenerating, isRefreshing, router]);

  const label = status === "failed" ? "Повторить" : "Продолжить генерацию";

  if (isGenerating) {
    return <p role="status" className="text-sm text-[var(--text-main)]">Создаём серию… Она появится здесь автоматически.</p>;
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="storyId" value={storyId} />
      <button
        type="submit"
        disabled={isPending}
        className="house-primary-button w-full disabled:opacity-70"
      >
        {isPending ? "Создаём серию..." : label}
      </button>
      {state.error ? <p className="text-sm text-red-300">{state.error}</p> : null}
    </form>
  );
}
