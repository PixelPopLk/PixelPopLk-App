-- On-demand catalogue loading.
-- Depends on 20261208000100_optimize_homepage_catalogue_rpc.sql from PR #79.
-- Applied to production on 2026-12-08. Keep this file in sync with that migration.

CREATE OR REPLACE FUNCTION public.catalogue_series_key(p_title text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $function$
  SELECT NULLIF(
    btrim(
      regexp_replace(
        regexp_replace(
          regexp_replace(
            regexp_replace(
              regexp_replace(
                lower(COALESCE(p_title, '')),
                '[[:space:]._-]*[Ss][0-9]{1,2}[[:space:]._-]*[Ee][0-9]{1,3}([[:space:]._-]+.*)?$',
                '', 'i'
              ),
              '[[:space:]._-]+Season[[:space:]._-]?[0-9]{1,2}[[:space:]._-]+Episode[[:space:]._-]?[0-9]{1,3}([[:space:]._-]+.*)?$',
              '', 'i'
            ),
            '[[:space:]._-]+[0-9]{1,2}x[0-9]{1,3}([[:space:]._-]+.*)?$',
            '', 'i'
          ),
          '[[:space:]._-]+(Episode|Epi|Ep)[[:space:]._-]?[0-9]{1,3}([[:space:]._-]+.*)?$',
          '', 'i'
        ),
        '[._]+', ' ', 'g'
      )
    ),
    ''
  );
$function$;

GRANT EXECUTE ON FUNCTION public.catalogue_series_key(text) TO anon, authenticated;

-- Return one lightweight card row per series instead of every episode row.
CREATE OR REPLACE FUNCTION public.get_catalog_series_page(
  p_genre text DEFAULT NULL,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE sql
STABLE
AS $function$
  WITH series_rows AS (
    SELECT
      s.id,
      s.created_at,
      s.updated_at,
      s.title,
      s.image_url,
      s.genre,
      s.rating,
      s.year,
      s.season,
      s.episode,
      s.download_count,
      s.has_telegram,
      public.catalogue_series_key(s.title) AS normalized_show_key
    FROM public.subtitles s
    WHERE
      (s.season IS NOT NULL AND s.episode IS NOT NULL)
      OR (
        LOWER(COALESCE(s.genre, '')) NOT LIKE '%movie%'
        AND (
          s.title ~* '^.*[[:space:]._-]*[Ss][0-9]{1,2}[[:space:]._-]*[Ee][0-9]{1,3}([[:space:]._-]+.*)?$'
          OR s.title ~* '^.*[[:space:]._-]+Season[[:space:]._-]?[0-9]{1,2}[[:space:]._-]+Episode[[:space:]._-]?[0-9]{1,3}([[:space:]._-]+.*)?$'
          OR s.title ~* '^.*[[:space:]._-]+[0-9]{1,2}x[0-9]{1,3}([[:space:]._-]+.*)?$'
          OR s.title ~* '^.*[[:space:]._-]+(Episode|Epi|Ep)[[:space:]._-]?[0-9]{1,3}([[:space:]._-]+.*)?$'
        )
      )
  ),
  grouped_shows AS (
    SELECT
      normalized_show_key,
      MAX(created_at) AS latest_created_at
    FROM series_rows
    WHERE NULLIF(TRIM(normalized_show_key), '') IS NOT NULL
    GROUP BY normalized_show_key
    HAVING
      NULLIF(TRIM(p_genre), '') IS NULL
      OR LOWER(TRIM(p_genre)) = 'all'
      OR BOOL_OR(
        CASE
          WHEN LOWER(TRIM(p_genre)) IN ('sci-fi', 'sci fi', 'scifi', 'science fiction') THEN
            genre ILIKE '%sci-fi%'
            OR genre ILIKE '%scifi%'
            OR genre ILIKE '%sci fi%'
            OR genre ILIKE '%science fiction%'
          ELSE genre ILIKE '%' || TRIM(p_genre) || '%'
        END
      )
  ),
  total_count AS (
    SELECT COUNT(*)::BIGINT AS cnt
    FROM grouped_shows
  ),
  paged_shows AS (
    SELECT normalized_show_key
    FROM grouped_shows
    ORDER BY latest_created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 24), 1), 48)
    OFFSET GREATEST(COALESCE(p_offset, 0), 0)
  ),
  series_summaries AS (
    SELECT
      canonical.id,
      latest.created_at,
      latest.updated_at,
      latest.title,
      latest.image_url,
      COALESCE(aggregate_data.genres, latest.genre) AS genre,
      COALESCE(aggregate_data.max_rating, latest.rating) AS rating,
      COALESCE(latest.year, canonical.year) AS year,
      latest.season,
      latest.episode,
      latest.download_count,
      COALESCE(aggregate_data.has_telegram, false) AS has_telegram,
      aggregate_data.episode_count,
      aggregate_data.season_count,
      latest.created_at AS sort_created_at,
      latest.id AS sort_latest_id
    FROM paged_shows selected
    JOIN LATERAL (
      SELECT source.*
      FROM series_rows source
      WHERE source.normalized_show_key = selected.normalized_show_key
      ORDER BY source.created_at DESC, source.id DESC
      LIMIT 1
    ) latest ON TRUE
    JOIN LATERAL (
      SELECT source.id, source.year
      FROM series_rows source
      WHERE source.normalized_show_key = selected.normalized_show_key
      ORDER BY
        CASE
          WHEN source.season ~ '^[0-9]+$'
            AND source.episode ~ '^[0-9]+$'
            AND source.season::INTEGER = 1
            AND source.episode::INTEGER = 1
          THEN 0 ELSE 1
        END,
        CASE WHEN source.season ~ '^[0-9]+$' THEN source.season::INTEGER END NULLS LAST,
        CASE WHEN source.episode ~ '^[0-9]+$' THEN source.episode::INTEGER END NULLS LAST,
        source.created_at ASC,
        source.id ASC
      LIMIT 1
    ) canonical ON TRUE
    JOIN LATERAL (
      SELECT
        string_agg(
          DISTINCT NULLIF(TRIM(genre_token), ''),
          ', '
          ORDER BY NULLIF(TRIM(genre_token), '')
        ) AS genres,
        MAX(source.rating) AS max_rating,
        COUNT(DISTINCT source.id)::INTEGER AS episode_count,
        COUNT(DISTINCT source.season)::INTEGER AS season_count,
        BOOL_OR(COALESCE(source.has_telegram, false)) AS has_telegram
      FROM series_rows source
      CROSS JOIN LATERAL regexp_split_to_table(COALESCE(source.genre, ''), '[,/|]') AS genres(genre_token)
      WHERE source.normalized_show_key = selected.normalized_show_key
    ) aggregate_data ON TRUE
  )
  SELECT jsonb_build_object(
    'total', (SELECT cnt FROM total_count),
    'items', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', summary.id,
            'created_at', summary.created_at,
            'updated_at', summary.updated_at,
            'title', summary.title,
            'image_url', summary.image_url,
            'genre', summary.genre,
            'rating', summary.rating,
            'year', summary.year,
            'season', summary.season,
            'episode', summary.episode,
            'download_count', summary.download_count,
            'has_telegram', summary.has_telegram,
            'episode_count', summary.episode_count,
            'season_count', summary.season_count
          )
          ORDER BY summary.sort_created_at DESC, summary.sort_latest_id DESC
        )
        FROM series_summaries summary
      ),
      '[]'::jsonb
    )
  );
$function$;

GRANT EXECUTE ON FUNCTION public.get_catalog_series_page(text, integer, integer)
  TO anon, authenticated;

-- Episode pages need the selected episode's full metadata plus only three IDs
-- for canonical-series and previous/next navigation. Do not return sibling rows.
CREATE OR REPLACE FUNCTION public.get_episode_navigation(p_episode_id bigint)
RETURNS jsonb
LANGUAGE sql
STABLE
AS $function$
  WITH target AS (
    SELECT
      s.id,
      public.catalogue_series_key(s.title) AS normalized_show_key
    FROM public.subtitles s
    WHERE
      s.id = p_episode_id
      AND s.season ~ '^[0-9]{1,2}$'
      AND s.episode ~ '^[0-9]{1,3}$'
  ),
  episode_rows AS (
    SELECT
      s.id,
      s.created_at,
      s.season::INTEGER AS season_number,
      s.episode::INTEGER AS episode_number
    FROM public.subtitles s
    JOIN target t
      ON public.catalogue_series_key(s.title) = t.normalized_show_key
    WHERE
      s.season ~ '^[0-9]{1,2}$'
      AND s.episode ~ '^[0-9]{1,3}$'
  ),
  ranked_episodes AS (
    SELECT
      id,
      season_number,
      episode_number,
      ROW_NUMBER() OVER (
        ORDER BY season_number ASC, episode_number ASC, created_at ASC, id ASC
      ) AS episode_position
    FROM episode_rows
  ),
  target_position AS (
    SELECT episode_position
    FROM ranked_episodes
    WHERE id = p_episode_id
  )
  SELECT CASE
    WHEN NOT EXISTS (SELECT 1 FROM target) THEN NULL
    ELSE jsonb_build_object(
      'series_id',
      (
        SELECT id
        FROM episode_rows
        ORDER BY
          CASE WHEN season_number = 1 AND episode_number = 1 THEN 0 ELSE 1 END,
          season_number ASC,
          episode_number ASC,
          created_at ASC,
          id ASC
        LIMIT 1
      ),
      'previous_episode_id',
      (
        SELECT previous.id
        FROM ranked_episodes previous
        CROSS JOIN target_position current_pos
        WHERE previous.episode_position < current_pos.episode_position
        ORDER BY previous.episode_position DESC
        LIMIT 1
      ),
      'next_episode_id',
      (
        SELECT next_episode.id
        FROM ranked_episodes next_episode
        CROSS JOIN target_position current_pos
        WHERE next_episode.episode_position > current_pos.episode_position
        ORDER BY next_episode.episode_position ASC
        LIMIT 1
      )
    )
  END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_episode_navigation(bigint)
  TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
