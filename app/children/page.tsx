import { ChildrenList } from "@/components/children/children-list";
import { HouseSection } from "@/components/dashboard/house-section";
import { CHILD_DELETION_REQUESTED_NOTICE } from "@/lib/config/children";
import { listChildrenByUser } from "@/lib/data/children";
import { requireUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function ChildrenPage({ searchParams }: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const user = await requireUser();
  const { notice } = await searchParams;
  const childrenItems = await listChildrenByUser(user.id);

  return (
    <HouseSection
      room="gallery"
      title="Профиль ребёнка"
    >
      <section aria-label="Профили детей">
        {notice === CHILD_DELETION_REQUESTED_NOTICE ? (
          <p role="status" className="mb-4 rounded-lg border border-[var(--border-soft)] bg-[var(--surface-primary)] p-4 text-sm text-[var(--text-main)]">
            Заявка принята. Удалим профиль и связанные сказки в течение трёх рабочих дней.
          </p>
        ) : null}
        <ChildrenList childrenItems={childrenItems} />
      </section>
    </HouseSection>
  );
}
