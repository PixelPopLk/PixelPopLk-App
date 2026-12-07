CREATE OR REPLACE FUNCTION public.search_homepage_subtitles(
  p_query text DEFAULT NULL::text,
  p_type text DEFAULT 'all'::text,
  p_genre text DEFAULT NULL::text,
  p_year text DEFAULT NULL::text,
  p_rating numeric DEFAULT NULL::numeric,
  p_movie_limit integer DEFAULT 48,
  p_series_limit integer DEFAULT 24
)
RETURNS SETOF jsonb
LANGUAGE sql
STABLE
AS $function$
  WITH filtered_rows AS (
    SELECT
      s.id,
      s.created_at,
      s.updated_at,
      s.title,
      s.image_url,
      s.genre,
      s.description,
      s.rating,
      s.year,
      s.season,
      s.episode,
      s.download_count,
      s.metatags,
      s.has_telegram,
      CASE
        WHEN s.season IS NOT NULL OR s.episode IS NOT NULL
        THEN COALESCE(
          NULLIF(
            regexp_replace(
              lower(s.title),
              '[[:space:]]*(season|s)[[:space:]]*[0-9]+.*$',
              '',
              'i'
            ),
            ''
          ),
          lower(s.title)
        )
        ELSE lower(s.title)
      END AS show_key
    FROM public.subtitles s
    WHERE
      (
        NULLIF(TRIM(p_query), '') IS NULL
        OR s.title ILIKE '%' || TRIM(p_query) || '%'
        OR s.title % TRIM(p_query)
        OR TRIM(p_query) <% s.title
        OR COALESCE(s.description, '') ILIKE '%' || TRIM(p_query) || '%'
        OR COALESCE(s.metatags, '') ILIKE '%' || TRIM(p_query) || '%'
        OR COALESCE(s.genre, '') ILIKE '%' || TRIM(p_query) || '%'
        OR COALESCE(s.year::TEXT, '') ILIKE '%' || TRIM(p_query) || '%'
      )
      AND (
        NULLIF(TRIM(p_genre), '') IS NULL
        OR s.genre ILIKE '%' || TRIM(p_genre) || '%'
      )
      AND (
        p_year IS NULL
        OR (
          p_year = 'Older'
          AND s.year <= 2022
        )
        OR s.year::TEXT = p_year
      )
      AND (p_rating IS NULL OR s.rating >= p_rating)
  ),
  movies AS (
    SELECT *
    FROM filtered_rows
    WHERE
      season IS NULL
      AND episode IS NULL
      AND (p_type = 'all' OR p_type = 'movie')
    ORDER BY created_at DESC, id DESC
    LIMIT LEAST(GREATEST(p_movie_limit, 1), 48)
  ),
  selected_series AS (
    SELECT
      show_key,
      MAX(created_at) AS latest_created
    FROM filtered_rows
    WHERE
      (season IS NOT NULL OR episode IS NOT NULL)
      AND (p_type = 'all' OR p_type IN ('tv', 'series'))
    GROUP BY show_key
    ORDER BY latest_created DESC
    LIMIT LEAST(GREATEST(p_series_limit, 1), 24)
  ),
  series_summaries AS (
    SELECT
      canonical.id,
      latest.created_at,
      latest.updated_at,
      latest.title,
      latest.image_url,
      COALESCE(aggregate_data.genres, latest.genre) AS genre,
      latest.description,
      aggregate_data.max_rating AS rating,
      latest.year,
      latest.season,
      latest.episode,
      latest.download_count,
      latest.has_telegram,
      aggregate_data.episode_count,
      aggregate_data.season_count
    FROM selected_series selected
    JOIN LATERAL (
      SELECT source.*
      FROM public.subtitles source
      WHERE
        (source.season IS NOT NULL OR source.episode IS NOT NULL)
        AND CASE
          WHEN source.season IS NOT NULL OR source.episode IS NOT NULL
          THEN COALESCE(
            NULLIF(
              regexp_replace(
                lower(source.title),
                '[[:space:]]*(season|s)[[:space:]]*[0-9]+.*$',
                '',
                'i'
              ),
              ''
            ),
            lower(source.title)
          )
          ELSE lower(source.title)
        END = selected.show_key
      ORDER BY source.created_at DESC, source.id DESC
      LIMIT 1
    ) latest ON TRUE
    JOIN LATERAL (
      SELECT source.id
      FROM public.subtitles source
      WHERE
        (source.season IS NOT NULL OR source.episode IS NOT NULL)
        AND CASE
          WHEN source.season IS NOT NULL OR source.episode IS NOT NULL
          THEN COALESCE(
            NULLIF(
              regexp_replace(
                lower(source.title),
                '[[:space:]]*(season|s)[[:space:]]*[0-9]+.*$',
                '',
                'i'
              ),
              ''
            ),
            lower(source.title)
          )
          ELSE lower(source.title)
        END = selected.show_key
      ORDER BY
        CASE
          WHEN source.season ~ '^[0-9]+$' AND source.episode ~ '^[0-9]+$'
            AND source.season::INTEGER = 1 AND source.episode::INTEGER = 1
          THEN 0 ELSE 1
        END,
        CASE WHEN source.season ~ '^[0-9]+$' THEN source.season::INTEGER END NULLS LAST,
        CASE WHEN source.episode ~ '^[0-9]+$' THEN source.episode::INTEGER END NULLS LAST,
        source.created_at,
        source.id
      LIMIT 1
    ) canonical ON TRUE
    JOIN LATERAL (
      SELECT
        string_agg(DISTINCT NULLIF(TRIM(genre_token), ''), ', ' ORDER BY NULLIF(TRIM(genre_token), '')) AS genres,
        MAX(source.rating) AS max_rating,
        COUNT(DISTINCT source.id)::INTEGER AS episode_count,
        COUNT(DISTINCT source.season)::INTEGER AS season_count
      FROM public.subtitles source
      CROSS JOIN LATERAL regexp_split_to_table(COALESCE(source.genre, ''), '[,/|]') AS genres(genre_token)
      WHERE
        (source.season IS NOT NULL OR source.episode IS NOT NULL)
        AND CASE
          WHEN source.season IS NOT NULL OR source.episode IS NOT NULL
          THEN COALESCE(
            NULLIF(
              regexp_replace(
                lower(source.title),
                '[[:space:]]*(season|s)[[:space:]]*[0-9]+.*$',
                '',
                'i'
              ),
              ''
            ),
            lower(source.title)
          )
          ELSE lower(source.title)
        END = selected.show_key
        AND (source.season IS NOT NULL OR source.episode IS NOT NULL)
    ) aggregate_data ON TRUE
  ),
  response_rows AS (
    SELECT
      jsonb_build_object(
        'id', id,
        'created_at', created_at,
        'updated_at', updated_at,
        'title', title,
        'image_url', image_url,
        'genre', genre,
        'description', description,
        'rating', rating,
        'year', year,
        'season', season,
        'episode', episode,
        'download_count', download_count,
        'metatags', NULL,
        'has_telegram', has_telegram
      ) AS payload,
      created_at AS sort_created,
      id::TEXT AS sort_id
    FROM movies

    UNION ALL

    SELECT
      jsonb_build_object(
        'id', id,
        'created_at', created_at,
        'updated_at', updated_at,
        'title', title,
        'image_url', image_url,
        'genre', genre,
        'description', description,
        'rating', rating,
        'year', year,
        'season', season,
        'episode', episode,
        'download_count', download_count,
        'metatags', NULL,
        'has_telegram', has_telegram,
        'episode_count', episode_count,
        'season_count', season_count
      ) AS payload,
      created_at AS sort_created,
      id::TEXT AS sort_id
    FROM series_summaries
  )
  SELECT payload
  FROM response_rows
  ORDER BY sort_created DESC, sort_id DESC;
$function$;
