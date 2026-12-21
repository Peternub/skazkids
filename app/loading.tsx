import { SlowLoadingHint } from "@/components/site/slow-loading-hint";

export default function Loading() {
  return (
    <main className="mx-auto min-h-[50svh] max-w-3xl px-5 py-16 text-center" role="status">
      <p className="font-semibold text-[var(--text-main)]">Загружаем страницу…</p>
      <div className="mt-4">
        <SlowLoadingHint />
      </div>
    </main>
  );
}
