import Link from "next/link";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { createSeries } from "@/app/actions/series";
import { StarterOfferButton } from "@/components/billing/starter-offer-button";
import { SeriesForm } from "@/components/stories/series-form";
import { NoticeDialog } from "@/components/ui/notice-dialog";
import { STARTER_OFFER } from "@/lib/config/starter-offer";
import { CHILD_PROFILE_REQUIRED_NOTICE, FIRST_CHILD_CREATED_NOTICE } from "@/lib/config/children";
import { SERIES_CREATION_REDIRECT } from "@/lib/billing/series-access";
import { listChildrenForSelection } from "@/lib/data/children";
import { getSeriesCreationAccess } from "@/lib/payments/series-access";
import { requireUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

type NewSeriesPageProps = {
  searchParams: Promise<{ notice?: string }>;
};

export default async function NewSeriesPage({ searchParams }: NewSeriesPageProps) {
  const user = await requireUser();
  const access = await getSeriesCreationAccess(user.id);

  if (!access.allowed) {
    redirect(SERIES_CREATION_REDIRECT);
  }

  const childrenItems = await listChildrenForSelection(user.id);
  if (childrenItems.length === 0) {
    redirect(`/children/new?notice=${CHILD_PROFILE_REQUIRED_NOTICE}`);
  }

  const { starterOfferStatus } = access;
  const { notice } = await searchParams;

  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-6 sm:px-10 sm:py-10">
      {notice === FIRST_CHILD_CREATED_NOTICE ? <NoticeDialog title="А теперь создадим сериал" /> : null}
      <Link href="/series" className="text-sm font-medium text-[var(--logo-text)]">
        Назад к сериалам
      </Link>
      <section className="mt-5 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-primary)] p-5 sm:mt-6 sm:p-8">
        <h1 className="text-2xl font-semibold text-[var(--text-main)] sm:text-3xl">Новый вечерний сериал</h1>
        <p className="mt-3 text-sm leading-6 text-[var(--text-soft)]">
          Один раз задайте героев, мир и правила. Потом каждый вечер достаточно нажать одну кнопку.
        </p>
        {starterOfferStatus !== "used" ? (
          <div className="mt-6 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-secondary)] p-4 sm:flex sm:items-center sm:justify-between sm:gap-6">
            <div>
              <p className="font-semibold text-[var(--text-main)]">
                {STARTER_OFFER.name} — {STARTER_OFFER.priceRub} ₽
              </p>
              <p className="mt-1 text-sm text-[var(--text-soft)]">
                {starterOfferStatus === "ready"
                  ? "Оплачено. Выберите 3 серии в форме."
                  : starterOfferStatus === "pending"
                    ? "Заявка создана. Ожидает подключения оплаты."
                    : "Разовая покупка, один раз на аккаунт."}
              </p>
            </div>
            {starterOfferStatus === "available" ? (
              <div className="mt-4 sm:mt-0 sm:min-w-48"><StarterOfferButton /></div>
            ) : null}
          </div>
        ) : null}
        <div className="mt-6 sm:mt-8">
          <SeriesForm
            action={createSeries}
            childrenItems={childrenItems}
            creationKey={randomUUID()}
            generationKey={randomUUID()}
            starterOfferReady={starterOfferStatus === "ready"}
          />
        </div>
      </section>
    </main>
  );
}
