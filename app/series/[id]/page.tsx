import Image from "next/image";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import {
  createSeriesEpisode,
  resumeStoryGeneration
} from "@/app/actions/episode-generation";
import { GenerationRecovery } from "@/components/stories/generation-recovery";
import { SeriesDeleteButton } from "@/components/stories/series-delete-button";
import { SeriesEpisodeForm } from "@/components/stories/series-episode-form";
import { findSeriesDetailsByUser } from "@/lib/data/series";
import { hasEpisodeAccess } from "@/lib/payments/series-access";
import { stripSeriesEpisodePlan } from "@/lib/stories/series-plan";
import { requireUser } from "@/lib/auth/server";
import styles from "./episode.module.css";

export const dynamic = "force-dynamic";

type SeriesDetailsPageProps = { params: Promise<{ id: string }> };

export default async function SeriesDetailsPage({ params }: SeriesDetailsPageProps) {
  const user = await requireUser();
  const { id } = await params;
  const { series, episodes } = await findSeriesDetailsByUser(user.id, id);

  if (!series) notFound();

  const child = series.children[0];
  const isGirl = child?.gender === "girl";
  const premise = stripSeriesEpisodePlan(series.premise)
    .replace(/^Основная идея: /, "")
    .replace(/^Постоянные герои: /m, "Герои: ");
  const completedEpisodes = episodes.filter((episode) => episode.status === "completed");
  const unfinishedEpisode = episodes.find((episode) => episode.status !== "completed");
  const episodesCount = completedEpisodes.length;
  const plannedEpisodes = series.planned_episodes;
  const isComplete = series.status === "completed" || episodesCount >= plannedEpisodes;
  const generationIsStale = unfinishedEpisode?.status === "generating" &&
    (unfinishedEpisode.generation_started_at === null ||
      new Date(unfinishedEpisode.generation_started_at).getTime() < Date.now() - 10 * 60 * 1000);
  const isGenerating = unfinishedEpisode?.status === "generating" && !generationIsStale;
  const needsPayment = !isComplete && (!unfinishedEpisode || unfinishedEpisode.status === "failed")
    && !(await hasEpisodeAccess(user.id, id));

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <Link href="/series" className={styles.back}><span aria-hidden="true">‹</span> Назад к сериалам</Link>
        <header className={styles.hero}>
          <div className={styles.art}>
            <Image
              src={isGirl ? "/series/workshop-girl.webp" : "/series/workshop-boy.webp"}
              alt=""
              fill
              priority
              unoptimized
            />
          </div>
          <div className={styles.intro}>
            <p className={styles.eyebrow}>{isGirl ? "Главная героиня" : "Главный герой"} · {child?.name}</p>
            <h1>{series.title}</h1>
            <div className={styles.progress}>
              <span>{episodesCount} из {plannedEpisodes} серий</span>
              <progress aria-label="Прогресс сериала" value={Math.min(episodesCount, plannedEpisodes)} max={plannedEpisodes} />
            </div>
            {premise ? <p className={styles.premise}>{premise}</p> : null}
            <div className="mt-4"><SeriesDeleteButton seriesId={series.id} label={series.title} /></div>
          </div>
        </header>

        <div className={styles.columns}>
          <aside id="new-episode" className={styles.panel}>
            {isComplete ? (
              <>
                <h2>Сериал завершён</h2>
                <p>Все {plannedEpisodes} серий готовы.</p>
                <Link href="/series?view=completed" className={`${styles.primary} mt-5`}>Открыть коллекцию</Link>
              </>
            ) : needsPayment ? (
              <>
                <h2>Чтобы продолжить сериал, выберите тариф</h2>
                <Link href="/billing#plans" className={`${styles.primary} mt-5`}>Доступные тарифы</Link>
              </>
            ) : unfinishedEpisode ? (
              <>
                <h2>
                  Серия {unfinishedEpisode.episode_number} из {plannedEpisodes}
                </h2>
                {!isGenerating && (
                  <p>{unfinishedEpisode.status === "pending"
                    ? "Серия сохранена. Можно продолжить создание."
                    : unfinishedEpisode.error_message ?? "Создание серии прервалось."}</p>
                )}
                <div className="mt-5">
                  <GenerationRecovery
                    action={resumeStoryGeneration}
                    isGenerating={isGenerating}
                    status={unfinishedEpisode.status}
                    storyId={unfinishedEpisode.id}
                  />
                </div>
              </>
            ) : (
              <>
                <h2>Серия {episodesCount + 1} из {plannedEpisodes}</h2>
                <p>Сериал продолжится по сюжету, даже если оставить поле пустым.</p>
                <div className="mt-5">
                  <SeriesEpisodeForm
                    action={createSeriesEpisode}
                    childId={series.child_id}
                    generationKey={randomUUID()}
                    seriesId={series.id}
                    hasEpisodes={episodesCount > 0}
                  />
                </div>
              </>
            )}
          </aside>

          <section className={styles.list} aria-labelledby="episode-list-title">
            <h2 id="episode-list-title">Все серии</h2>
            {episodes.length ? (
              <ol>
                {episodes.map((episode, index) => {
                  const content = (
                    <>
                      <span className={styles.number}>{episode.episode_number ?? index + 1}</span>
                      <span>{episode.title ?? (episode.status === "failed" ? "Не удалось создать" : "Создаётся…")}</span>
                    </>
                  );

                  return (
                    <li key={episode.id}>
                      {episode.status === "completed" ? (
                        <Link href={`/stories/${episode.id}`} className={styles.row} prefetch={false}>
                          {content}<span className={styles.chevron} aria-hidden="true" />
                        </Link>
                      ) : (
                        <div className={styles.row}>{content}</div>
                      )}
                      <div className="mt-1 flex justify-end">
                        <SeriesDeleteButton
                          seriesId={series.id}
                          episodeId={episode.id}
                          label={episode.title ?? `Серия ${episode.episode_number ?? index + 1}`}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : <p>Первая серия ещё не создана.</p>}
          </section>
        </div>
      </div>
    </main>
  );
}
