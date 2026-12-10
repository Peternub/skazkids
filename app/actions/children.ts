"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/account/ensure-profile";
import { CHILD_DELETION_REQUESTED_NOTICE, FIRST_CHILD_CREATED_NOTICE, MAX_CHILD_PROFILES } from "@/lib/config/children";
import { CHILD_DATA_CONSENT_VERSION } from "@/lib/config/legal";
import {
  countChildrenByUser,
  createChildRecord,
  requestChildDeletion,
  updateChildRecord
} from "@/lib/data/children";
import { requireUser } from "@/lib/auth/server";
import { getSeriesCreationAccess } from "@/lib/payments/series-access";
import { childSchema } from "@/lib/validators/children";

type ChildActionState = {
  error?: string;
};

export async function createChild(
  continueToSeries: boolean,
  _prevState: ChildActionState,
  formData: FormData
): Promise<ChildActionState> {
  const user = await requireUser();

  if (formData.get("legalRepresentative") !== "confirmed") {
    return { error: "Подтвердите, что вы родитель или иной законный представитель ребёнка." };
  }
  if (formData.get("childDataConsent") !== CHILD_DATA_CONSENT_VERSION) {
    return { error: "Для создания профиля отметьте согласие на обработку данных ребёнка в актуальной редакции." };
  }

  const parsed = childSchema.safeParse({
    name: formData.get("name"),
    age: formData.get("age"),
    gender: formData.get("gender"),
    interests: formData.get("interests"),
    fears: formData.get("fears"),
    additional_context: formData.get("additionalContext")
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Проверьте введенные данные"
    };
  }

  let childrenCount: number;
  try {
    await ensureUserProfile(user.id, user.email);
    childrenCount = await countChildrenByUser(user.id);
  } catch {
    return { error: "Не удалось проверить количество профилей" };
  }

  if (childrenCount >= MAX_CHILD_PROFILES) {
    return { error: `Можно создать не больше ${MAX_CHILD_PROFILES} профилей детей` };
  }

  let nextPath = continueToSeries ? "/series/new" : "/children";
  if (childrenCount === 0) {
    try {
      if (continueToSeries || (await getSeriesCreationAccess(user.id)).allowed) {
        nextPath = `/series/new?notice=${FIRST_CHILD_CREATED_NOTICE}`;
      }
    } catch {
      console.error("Не удалось проверить доступ к созданию сериала");
    }
  }

  const result = await createChildRecord(user.id, parsed.data, CHILD_DATA_CONSENT_VERSION);

  if (!result.ok) {
    if (result.reason === "limit") {
      return { error: `Можно создать не больше ${MAX_CHILD_PROFILES} профилей детей` };
    }

    if (result.reason === "missing_gender") {
      return {
        error: "В базе не применена миграция пола ребенка. Примените 20260420_006_add_child_gender.sql."
      };
    }

    console.error("createChild insert error");

    return {
      error: "Не удалось сохранить профиль ребенка"
    };
  }

  revalidatePath("/children");
  revalidatePath("/series/new");
  redirect(nextPath);
}

export async function updateChild(
  _prevState: ChildActionState,
  formData: FormData
): Promise<ChildActionState> {
  const user = await requireUser();
  const childId = formData.get("childId");

  if (typeof childId !== "string" || !childId) {
    return {
      error: "Не удалось найти профиль ребенка"
    };
  }

  const parsed = childSchema.safeParse({
    name: formData.get("name"),
    age: formData.get("age"),
    gender: formData.get("gender"),
    interests: formData.get("interests"),
    fears: formData.get("fears"),
    additional_context: formData.get("additionalContext")
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Проверьте введенные данные"
    };
  }

  const result = await updateChildRecord(user.id, childId, parsed.data);

  if (!result.ok) {
    if (result.reason === "missing_gender") {
      return {
        error: "В базе не применена миграция пола ребенка. Примените 20260420_006_add_child_gender.sql."
      };
    }

    console.error("updateChild error");

    return {
      error: "Не удалось обновить профиль ребенка"
    };
  }

  revalidatePath("/children");
  revalidatePath("/series/new");
  redirect("/children");
}

export async function submitChildDeletion(
  _prevState: ChildActionState,
  formData: FormData
): Promise<ChildActionState> {
  const user = await requireUser();
  const childId = z.string().uuid().safeParse(formData.get("childId"));

  if (!childId.success) {
    return { error: "Профиль ребёнка не найден" };
  }

  try {
    if (!(await requestChildDeletion(user.id, childId.data))) {
      return { error: "Профиль ребёнка не найден" };
    }
  } catch {
    return { error: "Не удалось принять заявку. Попробуйте ещё раз." };
  }

  revalidatePath("/children");
  revalidatePath(`/children/${childId.data}`);
  revalidatePath("/series/new");
  redirect(`/children?notice=${CHILD_DELETION_REQUESTED_NOTICE}`);
}
