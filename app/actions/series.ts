"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/account/ensure-profile";
import { SERIES_CREATION_REDIRECT } from "@/lib/billing/series-access";
import { findChildByUser } from "@/lib/data/children";
import { createSeriesWithFirstEpisode } from "@/lib/data/generation";
import { deleteSeriesContent } from "@/lib/data/series";
import { addSeriesEpisodePlan } from "@/lib/stories/series-plan";
import { scheduleStoryGeneration } from "@/lib/stories/generation";
import { getGenerationActionError } from "@/lib/stories/generation-errors";
import { requireUser } from "@/lib/auth/server";
import { getSeriesCreationAccess } from "@/lib/payments/series-access";

type SeriesActionState = {
  error?: string;
};

export async function deleteSeriesOrEpisode(
  seriesId: string,
  episodeId: string | undefined,
  fromLibrary: boolean,
  _prevState: SeriesActionState
): Promise<SeriesActionState> {
  const user = await requireUser();
  const uuid = z.string().uuid();
  if (!uuid.safeParse(seriesId).success || (episodeId !== undefined && !uuid.safeParse(episodeId).success)) {
    return { error: "Не удалось определить сериал или серию." };
  }

  try {
    const result = await deleteSeriesContent(user.id, seriesId, episodeId);
    if (result === "missing") return { error: "Сериал или серия уже удалены либо недоступны." };
    if (result === "generating") return { error: "Дождитесь завершения создания другой серии." };
  } catch (error) {
    console.error("Ошибка удаления сериала или серии", error);
    return { error: "Не удалось удалить. Попробуйте ещё раз." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/stories");
  revalidatePath("/series");
  revalidatePath(`/series/${seriesId}`);
  if (episodeId && fromLibrary) redirect(`/series?series=${seriesId}`);
  redirect(episodeId ? `/series/${seriesId}` : "/series");
}

const seriesSchema = z.object({
  childId: z.string().uuid("Выберите ребенка"),
  title: z.string().trim().min(2, "Напишите название сериала").max(120),
  premise: z.string().trim().min(5, "Коротко опишите героев и основную идею").max(600),
  plannedEpisodes: z.coerce.number().int().refine(
    (value) => value === 3 || (value >= 8 && value <= 16),
    "Выберите доступное количество серий"
  ),
  setting: z.string().trim().max(220).optional(),
  mainCharacters: z.string().trim().max(400).optional(),
  additionalWishes: z.string().trim().max(400).optional(),
  creationKey: z.string().uuid("Обновите страницу и попробуйте снова"),
  generationKey: z.string().uuid("Обновите страницу и попробуйте снова")
});

function cleanOptional(value: FormDataEntryValue | null) {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function buildSeriesPremise(input: z.infer<typeof seriesSchema>) {
  return [
    `Основная идея: ${input.premise}`,
    input.setting ? `Мир и места: ${input.setting}` : null,
    input.mainCharacters ? `Постоянные герои: ${input.mainCharacters}` : null,
    input.additionalWishes ? `Дополнительные пожелания: ${input.additionalWishes}` : null
  ]
    .filter(Boolean)
    .join("\n");
}

export async function createSeries(
  _prevState: SeriesActionState,
  formData: FormData
): Promise<SeriesActionState> {
  const user = await requireUser();
  await ensureUserProfile(user.id, user.email);

  const access = await getSeriesCreationAccess(user.id);
  if (!access.allowed) {
    redirect(SERIES_CREATION_REDIRECT);
  }

  const parsed = seriesSchema.safeParse({
    childId: formData.get("childId"),
    title: formData.get("title"),
    premise: formData.get("premise"),
    plannedEpisodes: formData.get("plannedEpisodes"),
    setting: cleanOptional(formData.get("setting")),
    mainCharacters: cleanOptional(formData.get("mainCharacters")),
    additionalWishes: cleanOptional(formData.get("additionalWishes")),
    creationKey: formData.get("creationKey"),
    generationKey: formData.get("generationKey")
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Проверьте данные сериала" };
  }

  const useStarterOffer = parsed.data.plannedEpisodes === 3 && access.starterOfferStatus === "ready";
  if (!useStarterOffer && !access.allowsStandard && !access.allowsPremium) {
    redirect("/billing#plans");
  }

  const { child } = await findChildByUser(user.id, parsed.data.childId);

  if (!child) {
    return { error: "Профиль ребенка не найден" };
  }

  const premise = addSeriesEpisodePlan(buildSeriesPremise(parsed.data), parsed.data.plannedEpisodes);

  let reservation;
  try {
    reservation = await createSeriesWithFirstEpisode({
      episodeCount: parsed.data.plannedEpisodes,
      premise,
      title: parsed.data.title,
      childId: child.id,
      creationKey: parsed.data.creationKey,
      generationInput: {},
      generationKey: parsed.data.generationKey,
      userId: user.id,
      useStarterOffer,
      usePremium: !useStarterOffer && access.allowsPremium
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("STARTER_OFFER")) {
      return { error: "Разовый пакет не оплачен или уже использован." };
    }

    return { error: getGenerationActionError(error) };
  }

  try {
    await scheduleStoryGeneration(user.id, reservation.story_id);
  } catch {
    // Сериал и первая серия сохранены; повтор доступен на странице сериала.
  }

  redirect(`/series/${reservation.series_id}`);
}
