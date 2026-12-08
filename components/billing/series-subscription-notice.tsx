import { StarterOfferButton } from "@/components/billing/starter-offer-button";
import { NoticeDialog } from "@/components/ui/notice-dialog";

export function SeriesSubscriptionNotice() {
  return (
    <NoticeDialog title="Сначала выберите способ доступа">
      <p className="mt-5 text-base leading-7 text-[var(--text-soft)] sm:text-lg">
        Перед тем, как создать сериал, надо оформить ежемесячную подписку, или воспользоваться специальным предложением
      </p>

      <div className="mx-auto mt-6 max-w-xs">
        <StarterOfferButton />
      </div>
    </NoticeDialog>
  );
}
