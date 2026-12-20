import Link from "next/link";
import { STARTER_OFFER } from "@/lib/config/starter-offer";
import type { getPaidStarterOffer } from "@/lib/data/billing";

type PaidStarterOffer = NonNullable<Awaited<ReturnType<typeof getPaidStarterOffer>>>;

export function StarterOfferSummary({ offer }: { offer: PaidStarterOffer }) {
  const seriesLink = offer.seriesId ? `/series/${offer.seriesId}` : "/series/new";
  const canOpen = offer.seriesId !== null || offer.status === "paid";

  return (
    <section
      aria-labelledby="starter-offer-summary-title"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-primary)] px-5 py-4 text-[var(--text-main)]"
    >
      <div>
        <h2 id="starter-offer-summary-title" className="font-semibold">Пробный пакет</h2>
        <p className="mt-1 text-sm text-[var(--text-soft)]">
          Осталось серий <strong>{offer.remaining} из {STARTER_OFFER.episodes}</strong>.
          {offer.remaining > 0 && " Эти серии уже оплачены."}
          {!canOpen && " Сериал удалён."}
        </p>
      </div>
      {canOpen && (
        <Link href={seriesLink} className="text-sm font-semibold text-[var(--logo-text)] underline underline-offset-4">
          {offer.seriesId ? "Открыть сериал" : "Создать сериал"}
        </Link>
      )}
    </section>
  );
}
