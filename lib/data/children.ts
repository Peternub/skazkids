import "server-only";

import { queryDatabase } from "@/lib/db/client";
import type { ChildRecord } from "@/lib/types/database";
import type { ChildInput } from "@/lib/validators/children";

export type EditableChild = Omit<ChildRecord, "gender"> & {
  gender?: ChildRecord["gender"];
};

export type ChildMutationResult =
  | { ok: true }
  | { ok: false; reason: "limit" | "missing_gender" | "unknown" };

function mapPostgresMutationError(error: unknown): ChildMutationResult {
  if (error instanceof Error && error.message.includes("CHILDREN_LIMIT_REACHED")) {
    return { ok: false, reason: "limit" };
  }

  return { ok: false, reason: "unknown" };
}

export async function countChildrenByUser(userId: string) {
  const result = await queryDatabase<{ count: number }>(
    "select count(*)::integer as count from public.children where user_id = $1",
    [userId]
  );
  return result.rows[0]?.count ?? 0;
}

export async function listChildrenByUser(userId: string) {
  const result = await queryDatabase<ChildRecord>(
    `
      select
        id,
        user_id,
        name,
        age,
        gender,
        interests,
        fears,
        additional_context,
        deletion_requested_at,
        created_at,
        updated_at
      from public.children
      where user_id = $1
      order by created_at desc
    `,
    [userId]
  );
  return result.rows;
}

export async function listChildrenForSelection(userId: string) {
  const children = await listChildrenByUser(userId);
  return children
    .filter((child) => !child.deletion_requested_at)
    .sort((left, right) => left.name.localeCompare(right.name, "ru"));
}

export async function findChildByUser(userId: string, childId: string) {
  const result = await queryDatabase<ChildRecord>(
    `
      select
        id,
        user_id,
        name,
        age,
        gender,
        interests,
        fears,
        additional_context,
        deletion_requested_at,
        created_at,
        updated_at
      from public.children
      where id = $1 and user_id = $2 and deletion_requested_at is null
      limit 1
    `,
    [childId, userId]
  );

  return {
    child: result.rows[0] ?? null,
    hasMissingGenderColumn: false
  };
}

export async function createChildRecord(userId: string, input: ChildInput, consentVersion: string) {
  try {
    await queryDatabase(
      `
        insert into public.children (
          user_id, name, age, gender, interests, fears, additional_context,
          consent_version, consent_recorded_at, representative_confirmed_at
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, now(), now())
      `,
      [
        userId,
        input.name,
        input.age,
        input.gender,
        input.interests,
        input.fears,
        input.additional_context,
        consentVersion
      ]
    );
    return { ok: true } as const;
  } catch (error) {
    return mapPostgresMutationError(error);
  }
}

export async function updateChildRecord(
  userId: string,
  childId: string,
  input: ChildInput
) {
  try {
    const result = await queryDatabase(
      `
        update public.children
        set
          name = $3,
          age = $4,
          gender = $5,
          interests = $6,
          fears = $7,
          additional_context = $8
        where id = $1 and user_id = $2 and deletion_requested_at is null
      `,
      [
        childId,
        userId,
        input.name,
        input.age,
        input.gender,
        input.interests,
        input.fears,
        input.additional_context
      ]
    );
    if (result.rowCount !== 1) return { ok: false, reason: "unknown" } as const;
    return { ok: true } as const;
  } catch (error) {
    return mapPostgresMutationError(error);
  }
}

export async function requestChildDeletion(userId: string, childId: string) {
  const result = await queryDatabase(
    `
      update public.children
      set deletion_requested_at = coalesce(deletion_requested_at, now())
      where id = $1 and user_id = $2
    `,
    [childId, userId]
  );
  return result.rowCount === 1;
}
