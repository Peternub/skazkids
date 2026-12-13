import Link from "next/link";
import { SeriesTree } from "@/components/stories/series-tree";
import { listSeriesByUser, type SeriesPreview } from "@/lib/data/series";
import { requireUser } from "@/lib/auth/server";
import styles from "./library.module.css";

export const dynamic = "force-dynamic";

type SeriesPageProps = {
  searchParams: Promise<{ series?: string; view?: string }>;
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
                  <p className={styles.eyebrow}>Текущий сериал</p>
                  <h2 id="current-series-title">{currentSeries.title}</h2>
                  <p className={styles.progress}>{episodes.length} из {getPlannedEpisodes(currentSeries)} серий</p>
                </header>

                {episodes.length ? (
                  <ol className={styles.episodes} aria-label="Готовые серии">
                    {episodes.map((episode, index) => {
                      const number = episode.episode_number ?? index + 1;
                      return (
                        <li key={episode.id}>
                          <Link href={`/stories/${episode.id}`} prefetch={false} className={styles.episode}>
                            <span className={styles.episodeNumber}>{number}</span>
                            <span>{episode.title ?? `Серия ${number}`}</span>
                            <span className={styles.chevron} aria-hidden="true" />
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                ) : null}
                <Link href={`/series/${currentSeries.id}#new-episode`} className={styles.primary}>
                  Новая серия
                </Link>
              </div>
            </section>
          </>
        ) : (
          <section className={styles.empty}>
            <h2>{completedSeries.length > 0 ? "Все сериалы завершены" : "Здесь появятся ваши сериалы"}</h2>
            <div>
              <Link href="/series/new" className={styles.primary}>Создать сериал</Link>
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
