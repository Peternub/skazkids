import Link from "next/link";
import { ChildrenList } from "@/components/children/children-list";
import { CHILD_DELETION_REQUESTED_NOTICE } from "@/lib/config/children";
import { listChildrenByUser } from "@/lib/data/children";
import { requireUser } from "@/lib/auth/server";
import styles from "./profiles.module.css";

export const dynamic = "force-dynamic";

export default async function ChildrenPage({ searchParams }: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const user = await requireUser();
  const { notice } = await searchParams;
  const childrenItems = await listChildrenByUser(user.id);

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <header className={styles.heading}>
          <Link href="/dashboard" className={styles.back}><span aria-hidden="true">‹</span> Вернуться в дом</Link>
          <h1>Профиль ребёнка</h1>
          <p>Здесь хранятся профили ваших детей и их интересы.</p>
        </header>
        {notice === CHILD_DELETION_REQUESTED_NOTICE ? (
          <p role="status" className={styles.notice}>
            Заявка принята. Удалим профиль и связанные сказки в течение трёх рабочих дней.
          </p>
        ) : null}
        <ChildrenList childrenItems={childrenItems} />
      </div>
    </main>
  );
}
