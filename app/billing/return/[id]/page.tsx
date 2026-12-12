import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { HouseSection } from "@/components/dashboard/house-section";
import { getCurrentUser } from "@/lib/auth/server";
import { getCheckoutUrl } from "@/lib/config/pricing";
import { getCheckoutStatus, getPaymentReturnUrl } from "@/lib/payments/checkout";
import { getYooKassaConfig, yooKassaPaymentId } from "@/lib/payments/yookassa";

export const dynamic = "force-dynamic";

export default async function PaymentReturnPage({ params }: { params: Promise<{ id: string }> }) {
  const parsed = yooKassaPaymentId.safeParse((await params).id);
  if (!parsed.success) notFound();

  const checkPath = getPaymentReturnUrl(parsed.data);
  const user = await getCurrentUser();
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(checkPath)}`);

  const result = await getCheckoutStatus(parsed.data, user.id, getYooKassaConfig());
  if (!result) notFound();
  const { checkout, confirmationUrl } = result;
  const succeeded = checkout.status === "succeeded";
  const canceled = checkout.status === "canceled" || checkout.status === "failed";
  const title = succeeded ? "Оплата подтверждена" : canceled ? "Платёж не завершён" : "Ожидаем оплату";

  return (
    <HouseSection room="study" title={title}>
      <section className="house-panel space-y-5">
        <p>{succeeded ? (checkout.is_test ? "Тестовая оплата прошла успешно." : "Доступ к оплаченному тарифу открыт.")
          : canceled ? "Можно вернуться к тарифу и попробовать ещё раз." : "Откройте платёжную форму или обновите статус, если уже оплатили."}</p>
        {succeeded && !checkout.is_test && <Link className="house-primary-button" href="/series/new">Создать сериал</Link>}
        {canceled && <Link className="house-primary-button" href={getCheckoutUrl(checkout.product_code)}>Вернуться к тарифу</Link>}
        {!succeeded && !canceled && (
          <div className="flex flex-wrap gap-3">
            {confirmationUrl && <a className="house-primary-button" href={confirmationUrl}>Перейти к оплате</a>}
            {!confirmationUrl && !checkout.external_payment_id && !checkout.renewal_period_end && (
              <Link className="house-primary-button" href={getCheckoutUrl(checkout.product_code)}>Вернуться к оплате</Link>
            )}
            <a className="house-secondary-button" href={checkPath}>Обновить статус</a>
          </div>
        )}
        <Link href="/billing" className="block text-sm underline">В личный кабинет</Link>
      </section>
    </HouseSection>
  );
}
