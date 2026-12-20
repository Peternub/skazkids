import Link from "next/link";
import { redirect } from "next/navigation";
import { getSeriesCreationAccess, hasEpisodeAccess } from "@/lib/payments/series-access";
import { SeriesTree } from "@/components/stories/series-tree";
import { SeriesDeleteButton } from "@/components/stories/series-delete-button";
import { listSeriesByUser, type SeriesPreview } from "@/lib/data/series";
import { requireUser } from "@/lib/auth/server";
import styles from "./library.module.css";

export const dynamic = "force-dynamic";

type SeriesPageProps = {
  searchParams: Promise<{ series?: string; view?: string; episode?: string }>;
};

function getPlannedEpisodes(series: SeriesPreview) {
  return series.planned_episodes;
}

function isComplete(series: SeriesPreview) {
  return series.status === "completed" || getCompletedEpisodes(series).length >= getPlannedEpisodes(series);
}

function getCompletedEpisodes(series: SeriesPreview) {
  return (series.stories ?? []).filter((episode) => episode.status === "completed");
}

export default async function SeriesPage({ searchParams }: SeriesPageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const showCompleted = params.view === "completed";
  const seriesItems = await listSeriesByUser(user.id);
  const activeSeries = seriesItems.filter((series) => !isComplete(series));
  const completedSeries = seriesItems.filter(isComplete);
  const currentSeries =
    activeSeries.find((series) => series.id === params.series) ?? activeSeries[0] ?? null;
  const episodes = currentSeries ? getCompletedEpisodes(currentSeries) : [];
  const canContinue = currentSeries
    ? currentSeries.stories.some((story) => story.status === "pending" || story.status === "generating")
      || await hasEpisodeAccess(user.id, currentSeries.id)
    : (await getSeriesCreationAccess(user.id)).allowed;

  if (params.episode === "new" && !canContinue) redirect("/billing#plans");

  return (
    <main className={styles.page}>
      <div className={styles.inner}>
        <header className={styles.heading}>
          <div>
            <Link href="/dashboard" className={styles.back}>
              <span aria-hidden="true">←</span> Вернуться в дом
            </Link>
            <h1>Библиотека</h1>
          </div>
          <Link
            href={showCompleted ? "/series" : "/series?view=completed"}
            className={styles.collectionLink}
          >
            {showCompleted ? "Текущий сериал" : `Коллекция · ${completedSeries.length}`}
          </Link>
        </header>
        {showCompleted ? (
          <section className={styles.collection} aria-labelledby="tree-collection-title">
            <h2 id="tree-collection-title">Завершённые сериалы</h2>
            {completedSeries.length ? (
              <div className={styles.collectionGrid}>
                {completedSeries.map((series) => (
                  <article key={series.id} className={styles.collectionCard}>
                    <SeriesTree
                      compact
                      title={series.title}
                      plannedEpisodes={getPlannedEpisodes(series)}
                      episodes={getCompletedEpisodes(series)}
                    />
                    <div className={styles.collectionCopy}>
                      <h3>{series.title}</h3>
                      <p>{getPlannedEpisodes(series)} серий</p>
                      <Link href={`/series/${series.id}`}>Открыть сериал</Link>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className={styles.empty}>
                <p>Коллекция пока пуста.</p>
                <Link href="/series" className={styles.primary}>К текущему сериалу</Link>
              </div>
            )}
          </section>
        ) : currentSeries ? (
          <>
            {activeSeries.length > 1 ? (
              <nav className={styles.switcher} aria-label="Сериалы в работе">
                {activeSeries.map((series) => (
                  <Link
                    key={series.id}
                    href={`/series?series=${series.id}`}
                    aria-current={series.id === currentSeries.id ? "page" : undefined}
                  >
                    {series.title}
                  </Link>
                ))}
              </nav>
            ) : null}

            <section className={styles.current} aria-labelledby="current-series-title">
              <SeriesTree
                title={currentSeries.title}
                plannedEpisodes={getPlannedEpisodes(currentSeries)}
                episodes={episodes}
              />
              <div className={styles.currentCopy}>
                <header className={styles.currentHeading}>
                  <div className={styles.currentHeadingTop}>
                    <p className={styles.eyebrow}>Текущий сериал</p>
                    <SeriesDeleteButton
                      fromLibrary
                      className={styles.deleteButton}
                      seriesId={currentSeries.id}
                      label={currentSeries.title}
                    />
                  </div>
                  <h2 id="current-series-title">{currentSeries.title}</h2>
                  <p className={styles.progress}>{episodes.length} из {getPlannedEpisodes(currentSeries)} серий</p>
                </header>

                {episodes.length ? (
                  <ol className={styles.episodes} aria-label="Готовые серии">
                    {episodes.map((episode, index) => {
                      const number = episode.episode_number ?? index + 1;
                      return (
                        <li key={episode.id} className={styles.episode}>
                          <Link href={`/stories/${episode.id}`} prefetch={false} className={styles.episodeLink}>
                            <span className={styles.episodeNumber}>{number}</span>
                            <span>{episode.title ?? `Серия ${number}`}</span>
                          </Link>
                          <SeriesDeleteButton
                            fromLibrary
                            className={styles.deleteButton}
                            seriesId={currentSeries.id}
                            episodeId={episode.id}
                            label={episode.title ?? `Серия ${number}`}
                          />
                        </li>
                      );
                    })}
                  </ol>
                ) : null}
                <Link href={canContinue ? `/series/${currentSeries.id}#new-episode` : "/billing#plans"} className={styles.primary}>
                  {canContinue ? "Новая серия" : "Доступные тарифы"}
                </Link>
              </div>
            </section>
          </>
        ) : (
          <section className={styles.empty}>
            <h2>{completedSeries.length > 0 ? "Все сериалы завершены" : "Здесь появятся ваши сериалы"}</h2>
            <div>
              <Link href={canContinue ? "/series/new" : "/billing#plans"} className={styles.primary}>
                {canContinue ? "Создать сериал" : "Доступные тарифы"}
              </Link>
              {completedSeries.length > 0 ? (
                <Link href="/series?view=completed" className={styles.collectionLink}>Открыть коллекцию</Link>
              ) : null}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
