import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { PaymentPanel } from "@/components/billing/payment-panel";
import styles from "@/components/billing/payment-panel.module.css";
import { getCurrentUser } from "@/lib/auth/server";
import { getCheckoutUrl, getMagicPlan } from "@/lib/config/pricing";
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
  const plan = getMagicPlan(checkout.product_code);
  const succeeded = checkout.status === "succeeded";
  const canceled = checkout.status === "canceled" || checkout.status === "failed";
  const title = succeeded ? "Оплата подтверждена" : canceled ? "Платёж не завершён" : "Ожидаем оплату";
  const showCheckoutLink = !checkout.external_payment_id && !checkout.renewal_period_end;

  return (
    <PaymentPanel title={title}>
      <p className={styles.description}>
        {succeeded ? (checkout.is_test
          ? "Тестовая оплата прошла успешно."
          : checkout.package_episodes !== null
            ? checkout.package_premium
              ? "Премиум-серии добавлены на семейный баланс."
              : "Купленные серии добавлены на семейный баланс."
            : "Доступ к оплаченному тарифу открыт.")
          : canceled ? "Можно вернуться к тарифу и попробовать ещё раз."
            : "Когда ЮKassa подтвердит платёж, здесь появится результат."}
      </p>
      <p className={styles.price}>
        <strong>{checkout.amount_rub} ₽</strong>
        {plan && <span>{plan.name}</span>}
      </p>
      {succeeded && !checkout.is_test && <Link className={styles.action} href="/series/new">Создать сериал</Link>}
      {canceled && <Link className={styles.action} href={getCheckoutUrl(checkout.product_code)}>Вернуться к тарифу</Link>}
      {!succeeded && !canceled && (
        <div className={styles.actions}>
          {confirmationUrl ? <a className={styles.action} href={confirmationUrl}>Перейти к оплате</a>
            : showCheckoutLink && <Link className={styles.action} href={getCheckoutUrl(checkout.product_code)}>Вернуться к оплате</Link>}
          <a className={confirmationUrl || showCheckoutLink ? styles.secondary : styles.action} href={checkPath}>Обновить статус</a>
        </div>
      )}
      <div className={styles.links}>
        <Link href="/billing">В личный кабинет</Link>
      </div>
    </PaymentPanel>
  );
}
