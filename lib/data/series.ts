import "server-only";

import { getDatabasePool, queryDatabase } from "@/lib/db/client";
import type { ChildRecord } from "@/lib/types/database";

export type SeriesEpisodePreview = {
  id: string;
  title: string | null;
  status: string;
  episode_number: number | null;
};

export type SeriesPreview = {
  children: Array<{ name: string }>;
  id: string;
  premise: string;
  planned_episodes: number;
  status: string;
  stories: SeriesEpisodePreview[];
  title: string;
  updated_at: string;
};

export type SeriesDetails = {
  children: Array<Pick<ChildRecord, "name" | "gender">>;
  id: string;
  child_id: string;
  title: string;
  premise: string;
  planned_episodes: number;
  status: string;
};

export type SeriesDetailsEpisode = SeriesEpisodePreview & {
  error_message: string | null;
  generation_started_at: string | null;
  created_at: string;
};

export async function listSeriesByUser(userId: string) {
  const result = await queryDatabase<SeriesPreview>(
    `
      select
        series.id,
        series.title,
        series.premise,
        series.planned_episodes,
        series.status,
        series.updated_at,
        jsonb_build_array(jsonb_build_object('name', child.name)) as children,
        coalesce(
          (
            select jsonb_agg(
              jsonb_build_object(
                'id', story.id,
                'title', story.title,
                'status', story.status,
                'episode_number', story.episode_number
              )
              order by story.episode_number
            )
            from public.stories story
            where story.series_id = series.id and story.user_id = $1
          ),
          '[]'::jsonb
        ) as stories
      from public.story_series series
      join public.children child
        on child.id = series.child_id and child.user_id = $1
      where series.user_id = $1
      order by series.updated_at desc
    `,
    [userId]
  );
  return result.rows;
}

export async function findSeriesDetailsByUser(userId: string, seriesId: string) {
  const [seriesResult, episodesResult] = await Promise.all([
    queryDatabase<SeriesDetails>(
      `
        select
          series.id,
          series.child_id,
          series.title,
          series.premise,
          series.planned_episodes,
          series.status,
          jsonb_build_array(jsonb_build_object('name', child.name, 'gender', child.gender)) as children
        from public.story_series series
        join public.children child
          on child.id = series.child_id and child.user_id = $1
        where series.id = $2 and series.user_id = $1
        limit 1
      `,
      [userId, seriesId]
    ),
    queryDatabase<SeriesDetailsEpisode>(
      `
        select
          id,
          title,
          status,
          episode_number,
          error_message,
          generation_started_at,
          created_at
        from public.stories
        where series_id = $2 and user_id = $1
        order by episode_number asc
      `,
      [userId, seriesId]
    )
  ]);

  return {
    series: seriesResult.rows[0] ?? null,
    episodes: episodesResult.rows
  };
}

export async function deleteSeriesContent(userId: string, seriesId: string, episodeId?: string) {
  const client = await getDatabasePool().connect();

  try {
    await client.query("begin");
    // Используем ту же блокировку, что и при резервировании новой серии.
    await client.query("select pg_advisory_xact_lock(hashtextextended($1::uuid::text, 0))", [userId]);

    // Генерация блокирует сначала запись эпизода, затем родительский сериал.
    const { rows: episodes } = await client.query<{
      id: string;
      episode_number: number;
      status: string;
    }>(
      `select id, episode_number, status from public.stories
       where user_id = $1 and series_id = $2 order by episode_number for update`,
      [userId, seriesId]
    );
    const { rowCount } = await client.query(
      "select id from public.story_series where user_id = $1 and id = $2 for update",
      [userId, seriesId]
    );
    const episode = episodes.find((item) => item.id === episodeId);

    if (!rowCount || (episodeId && !episode)) {
      await client.query("rollback");
      return "missing";
    }

    if (!episode) {
      await client.query("delete from public.story_series where user_id = $1 and id = $2", [userId, seriesId]);
    } else {
      const remaining = episodes.filter((item) => item.id !== episode.id);
      if (remaining.some((item) => item.status === "generating")) {
        await client.query("rollback");
        return "generating";
      }

      await client.query("delete from public.stories where user_id = $1 and series_id = $2 and id = $3", [
        userId, seriesId, episode.id
      ]);
      for (const [index, item] of remaining.entries()) {
        const number = index + 1;
        if (item.episode_number !== number) {
          await client.query("update public.stories set episode_number = $2 where id = $1", [item.id, number]);
        }
      }

      await client.query(
        `update public.story_series
         set status = case
               when exists (select 1 from public.stories where series_id = $2 and status = 'pending') then 'pending'
               when exists (select 1 from public.stories where series_id = $2 and status = 'failed') then 'failed'
               else 'active'
             end,
             last_error = case when $3 then null else last_error end,
             generation_started_at = null,
             series_memory = case when $4 then jsonb_build_object(
               'characters', '[]'::jsonb,
               'facts', '[]'::jsonb,
               'open_threads', '[]'::jsonb,
               'episode_summaries', coalesce(
                 (select jsonb_agg(left(summary, 250) order by episode_number)
                  from public.stories where series_id = $2 and status = 'completed' and summary is not null),
                 '[]'::jsonb
               )
             ) else series_memory end
         where user_id = $1 and id = $2`,
        [userId, seriesId, episode.status !== "completed", episode.status === "completed"]
      );
    }

    await client.query("commit");
    return "deleted";
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
