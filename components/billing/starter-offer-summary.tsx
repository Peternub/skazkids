import Link from "next/link";
import { STARTER_OFFER } from "@/lib/config/starter-offer";
import type { getPaidStarterOffer } from "@/lib/data/billing";
import styles from "@/app/billing/billing.module.css";

type PaidStarterOffer = NonNullable<Awaited<ReturnType<typeof getPaidStarterOffer>>>;

export function StarterOfferSummary({ offer, paidDate }: { offer: PaidStarterOffer; paidDate: string }) {
  const seriesLink = offer.seriesId ? `/series/${offer.seriesId}` : "/series/new";
  const canOpen = offer.seriesId !== null || offer.status === "paid";

  return (
    <div className={styles.overview}>
      <section className={styles.card} aria-labelledby="starter-offer-summary-title">
        <div className={styles.planHeading}>
          <h2 id="starter-offer-summary-title">Пробный пакет</h2>
          <span className={styles.status} data-status={offer.remaining > 0 ? "active" : undefined}>
            {offer.remaining > 0 ? "Активен" : "Завершён"}
          </span>
        </div>
        <p className={styles.price}>
          <strong>{offer.priceRub.toLocaleString("ru-RU")} ₽</strong>
          <span>один раз</span>
        </p>
        <p className={styles.description}>Один персональный сериал из трёх связанных серий.</p>
        <dl className={styles.facts}>
          <div><dt>Оплачен</dt><dd>{paidDate}</dd></div>
          <div><dt>Автопродление</dt><dd>Не предусмотрено</dd></div>
        </dl>
        {canOpen && (
          <div className={styles.actions}>
            <Link href={seriesLink} className={styles.primary}>
              {offer.seriesId ? "Открыть сериал" : "Создать сериал"}
            </Link>
          </div>
        )}
      </section>
      <section className={`${styles.card} ${styles.usage}`} aria-labelledby="starter-offer-usage-title">
        <h2 id="starter-offer-usage-title">Использование серий</h2>
        <p className={styles.count}>
          <strong>{offer.remaining}</strong>
          <span>осталось из {STARTER_OFFER.episodes} серий</span>
        </p>
        <div className={styles.limited}>
          {!canOpen ? "Сериал удалён." : offer.remaining > 0 ? "Оставшиеся серии уже оплачены." : "Все серии пакета использованы."}
          <progress value={offer.remaining} max={STARTER_OFFER.episodes} aria-label="Остаток оплаченных серий" />
        </div>
      </section>
    </div>
  );
}
