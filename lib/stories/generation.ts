import "server-only";
import { hasEpisodeAccess } from "@/lib/payments/series-access";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { generateStory } from "@/lib/ai/generate-story";
import { classifyGenerationError } from "@/lib/analytics/generation-events";
import { estimateAiCostUsd } from "@/lib/config/ai-pricing";
import { parsePrivateAliases } from "@/lib/ai/pseudonymization";
import { parseSeriesMemory } from "@/lib/ai/story-memory";
import {
  claimStoryGeneration,
  completeStoryGeneration,
  failStoryGeneration,
  findStoryGenerationState,
  getGenerationContext,
  recordGenerationAnalytics
} from "@/lib/data/generation";
import { getGenerationActionError } from "@/lib/stories/generation-errors";
import { finaleMinimumWords, isShortFinale } from "@/lib/stories/generation-length";
import { stripSeriesEpisodePlan } from "@/lib/stories/series-plan";
import type { StoryInput } from "@/lib/validators/stories";

const generationInputSchema = z.object({
  situation: z.string().trim().max(500).optional().default("")
});

export type GenerationInput = z.infer<typeof generationInputSchema>;

function buildStoryRequest(input: {
  childId: string;
  episodeNumber: number;
  plannedEpisodes: number;
  generationInput: GenerationInput;
  seriesTitle: string;
  seriesPremise: string;
}): StoryInput {
  const isFinale = input.episodeNumber >= input.plannedEpisodes;
  const premise = stripSeriesEpisodePlan(input.seriesPremise).replace(
    /\r?\nФормат: каждая новая серия создается одной кнопкой, продолжает общий сюжет, мягко закрывает вечер и оставляет спокойный повод вернуться завтра\.$/u,
    ""
  );

  return {
    childId: input.childId,
    storyMode: "adventure",
    durationMinutes: 5,
    situation: input.generationInput.situation || "отдельное пожелание родителя не указано",
    setting: `мир сериала «${input.seriesTitle}»`,
    goal: isFinale
      ? "разыграть кульминацию и результат решения героя в полноценных сценах, затем закончить спокойной сценой"
      : "завершить сегодняшнее событие и показать результат, который ведёт к следующей серии",
    additionalCharacters: undefined,
    extraWishes: `ПАСПОРТ СЕРИАЛА «${input.seriesTitle}»:\n\n${premise}`
  };
}

export async function scheduleStoryGeneration(userId: string, storyId: string) {
  const existingStory = await findStoryGenerationState(userId, storyId);

  if (!existingStory?.series_id) {
    throw new Error("STORY_NOT_FOUND");
  }

  if (existingStory.status === "completed") {
    return existingStory.series_id;
  }

  if (existingStory.status === "failed" && !(await hasEpisodeAccess(userId, existingStory.series_id))) {
    throw new Error("EPISODE_PACK_EMPTY");
  }

  const claimed = await claimStoryGeneration(userId, storyId);

  if (!claimed) {
    const currentStory = await findStoryGenerationState(userId, storyId);

    if (currentStory?.status === "completed" && currentStory.series_id) {
      return currentStory.series_id;
    }

    throw new Error("GENERATION_IN_PROGRESS");
  }

  after(() => generateClaimedStory(userId, storyId));
  return existingStory.series_id;
}

async function generateClaimedStory(userId: string, storyId: string) {
  const requestId = randomBytes(32).toString("hex");
  let aiStartedAt: number | null = null;
  let aiLatencyMs: number | null = null;
  let analyticsProvider = process.env.AI_PROVIDER_CODE || "openai";
  let analyticsModel = process.env.OPENAI_MODEL || "unknown";
  let inputTokens = 0;
  let outputTokens = 0;
  let estimatedCostUsd: number | null = null;

  try {
    const context = await getGenerationContext(userId, storyId);

    if (!context) {
      throw new Error("GENERATION_CONTEXT_NOT_FOUND");
    }

    const { child, series, story } = context;
    analyticsModel = series.model_code;

    const generationInput = generationInputSchema.parse(story.generation_input ?? {});
    const request = buildStoryRequest({
      childId: child.id,
      episodeNumber: story.episode_number,
      plannedEpisodes: series.planned_episodes,
      generationInput,
      seriesTitle: series.title,
      seriesPremise: series.premise
    });
    aiStartedAt = Date.now();
    const params = {
      child,
      request,
      episodeNumber: story.episode_number,
      plannedEpisodes: series.planned_episodes,
      seriesMemory: parseSeriesMemory(series.series_memory),
      privateAliases: parsePrivateAliases(series.private_aliases),
      requestId,
      modelCode: series.model_code
    };
    async function generateAndRecordUsage(attempt: typeof params) {
      const generated = await generateStory(attempt);
      analyticsProvider = generated.provider;
      analyticsModel = generated.model;
      inputTokens += generated.usage.inputTokens;
      outputTokens += generated.usage.outputTokens;
      try {
        estimatedCostUsd = estimateAiCostUsd({ model: generated.model, inputTokens, outputTokens });
      } catch (error) {
        console.error("AI pricing config invalid", {
          message: error instanceof Error ? error.message : "UNKNOWN"
        });
      }
      return generated;
    }

    let generated = await generateAndRecordUsage(params);
    if (isShortFinale(generated.text, params.episodeNumber, params.plannedEpisodes)) {
      generated = await generateAndRecordUsage({
        ...params,
        requestId: randomBytes(32).toString("hex"),
        request: {
          ...request,
          goal: `${request.goal}. Напиши полную серию объёмом 700–950 слов и проверь перед ответом, что в тексте хотя бы ${finaleMinimumWords} слов.`
        }
      });
      if (isShortFinale(generated.text, params.episodeNumber, params.plannedEpisodes)) {
        throw new Error("AI_INVALID_FINALE_LENGTH");
      }
    }
    aiLatencyMs = Date.now() - aiStartedAt;
    const seriesId = await completeStoryGeneration({
      memory: generated.memory,
      privateAliases: generated.privateAliases,
      provider: generated.provider,
      storyId,
      summary: generated.summary,
      text: generated.text,
      title: generated.title,
      userId
    });
    try {
      await recordGenerationAnalytics({
        requestId,
        storyId,
        status: "succeeded",
        provider: generated.provider,
        model: generated.model,
        latencyMs: aiLatencyMs,
        inputTokens,
        outputTokens,
        estimatedCostUsd,
        errorCategory: null
      });
    } catch (error) {
      console.error("Generation analytics write failed", {
        message: error instanceof Error ? error.message : "UNKNOWN"
      });
    }
    return seriesId;
  } catch (error) {
    const message = error instanceof Error ? error.message : "GENERATION_FAILED";
    if (aiStartedAt !== null) {
      try {
        await recordGenerationAnalytics({
          requestId,
          storyId,
          status: "failed",
          provider: analyticsProvider,
          model: analyticsModel,
          latencyMs: aiLatencyMs ?? Date.now() - aiStartedAt,
          inputTokens,
          outputTokens,
          estimatedCostUsd,
          errorCategory: classifyGenerationError(error)
        });
      } catch (analyticsError) {
        console.error("Generation analytics write failed", {
          message: analyticsError instanceof Error ? analyticsError.message : "UNKNOWN"
        });
      }
    }
    await failStoryGeneration(
      userId,
      storyId,
      getGenerationActionError(error)
    );
    console.error("processStoryGeneration failed", { message });
    throw error;
  }
}
