import { NoticeDialog } from "@/components/ui/notice-dialog";

export function SeriesSubscriptionNotice() {
  return (
    <NoticeDialog title="Сначала выберите пакет серий">
      <p className="mt-5 text-base leading-7 text-[var(--text-soft)] sm:text-lg">
        Для создания сериала купите пакет серий или оформите пробный сериал.
      </p>
    </NoticeDialog>
  );
}
