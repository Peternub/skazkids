import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./payment-panel.module.css";

type PaymentPanelProps = {
  title: string;
  children: ReactNode;
  guest?: boolean;
};

export function PaymentPanel({ title, children, guest }: PaymentPanelProps) {
  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <Link href={guest ? "/" : "/dashboard"} className={styles.back}>
          <span aria-hidden="true">←</span>
          {guest ? "На главную" : "Вернуться в дом"}
        </Link>

        <section className={styles.card} aria-labelledby="payment-title">
          <div className={styles.content}>
            <h1 id="payment-title" className={styles.title}>{title}</h1>
            {children}
          </div>
          <div className={styles.art}>
            <Image
              src="/billing/bedtime-reading.webp"
              alt=""
              fill
              priority
              sizes="(max-width: 760px) calc(100vw - 32px), (max-width: 1650px) 50vw, 825px"
            />
          </div>
        </section>
      </div>
    </main>
  );
}
