-- =====================================================================================
-- PixelPopLK — Supabase Egress Optimization (supabase fix 1)
-- =====================================================================================
-- උපදෙස් (Instructions):
-- මෙම SQL script එක ඔබේ Supabase Dashboard -> SQL Editor එකට copy-paste කර "RUN" කරන්න.
-- මෙමඟින් /movies, /tv-series, සහ /search පිටු වලදී මුළු database එකම download
-- වීම නවත්වා, අවශ්‍ය page එකට අදාළ items ටික පමණක් lightweight ලෙස ලබාදෙයි.
-- =====================================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- 1. Paginated Movies RPC (Lightweight columns only — no description/metatags/links)
CREATE OR REPLACE FUNCTION public.get_catalog_movies_page(
  p_genre TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 24,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE sql
STABLE
AS $$
  WITH base_movies AS (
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
      s.has_telegram
    FROM public.subtitles s
    WHERE NOT (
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
    )
    AND (
      NULLIF(TRIM(p_genre), '') IS NULL
      OR LOWER(TRIM(p_genre)) = 'all'
      OR (
        LOWER(TRIM(p_genre)) IN ('sci-fi', 'sci fi', 'scifi', 'science fiction')
        AND (
          s.genre ILIKE '%sci-fi%'
          OR s.genre ILIKE '%scifi%'
          OR s.genre ILIKE '%sci fi%'
          OR s.genre ILIKE '%science fiction%'
        )
      )
      OR (
        LOWER(TRIM(p_genre)) NOT IN ('sci-fi', 'sci fi', 'scifi', 'science fiction')
        AND s.genre ILIKE '%' || TRIM(p_genre) || '%'
      )
    )
  ),
  total_count AS (
    SELECT COUNT(*)::BIGINT AS cnt FROM base_movies
  ),
  paged AS (
    SELECT *
    FROM base_movies
    ORDER BY created_at DESC, id DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 24), 1), 60)
    OFFSET GREATEST(COALESCE(p_offset, 0), 0)
  )
  SELECT jsonb_build_object(
    'total', (SELECT cnt FROM total_count),
    'items', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'created_at', p.created_at,
            'updated_at', p.updated_at,
            'title', p.title,
            'image_url', p.image_url,
            'genre', p.genre,
            'rating', p.rating,
            'year', p.year,
            'season', p.season,
            'episode', p.episode,
            'download_count', p.download_count,
            'has_telegram', p.has_telegram
          )
          ORDER BY p.created_at DESC, p.id DESC
        )
        FROM paged p
      ),
      '[]'::jsonb
    )
  );
$$;

-- 2. Paginated TV Series RPC (Groups by show, pages by series count, returns lightweight episode rows)
CREATE OR REPLACE FUNCTION public.get_catalog_series_page(
  p_genre TEXT DEFAULT NULL,
  p_limit INTEGER DEFAULT 24,
  p_offset INTEGER DEFAULT 0
)
RETURNS JSONB
LANGUAGE sql
STABLE
AS $$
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
      LOWER(
        TRIM(
          REGEXP_REPLACE(
            REGEXP_REPLACE(
              TRIM(
                REGEXP_REPLACE(
                  REGEXP_REPLACE(
                    REGEXP_REPLACE(
                      REGEXP_REPLACE(
                        LOWER(COALESCE(s.title, '')),
                        '[[:space:]._-]*[Ss][0-9]{1,2}[[:space:]._-]*[Ee][0-9]{1,3}([[:space:]._-]+.*)?$',
                        '',
                        1, 0, 'i'
                      ),
                      '[[:space:]._-]+Season[[:space:]._-]?[0-9]{1,2}[[:space:]._-]+Episode[[:space:]._-]?[0-9]{1,3}([[:space:]._-]+.*)?$',
                      '',
                      1, 0, 'i'
                    ),
                    '[[:space:]._-]+[0-9]{1,2}x[0-9]{1,3}([[:space:]._-]+.*)?$',
                    '',
                    1, 0, 'i'
                  ),
                  '[[:space:]._-]+(Episode|Epi|Ep)[[:space:]._-]?[0-9]{1,3}([[:space:]._-]+.*)?$',
                  '',
                  1, 0, 'i'
                )
              ),
              '[._]+',
              ' ',
              'g'
            ),
            '[[:space:]]+',
            ' ',
            'g'
          )
        )
      ) AS normalized_show_key
    FROM public.subtitles s
    WHERE (s.season IS NOT NULL AND s.episode IS NOT NULL)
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
    WHERE NULLIF(normalized_show_key, '') IS NOT NULL
    GROUP BY normalized_show_key
    HAVING (
      NULLIF(TRIM(p_genre), '') IS NULL
      OR LOWER(TRIM(p_genre)) = 'all'
      OR BOOL_OR(
        CASE
          WHEN LOWER(TRIM(p_genre)) IN ('sci-fi', 'sci fi', 'scifi', 'science fiction') THEN
            genre ILIKE '%sci-fi%'
            OR genre ILIKE '%scifi%'
            OR genre ILIKE '%sci fi%'
            OR genre ILIKE '%science fiction%'
          ELSE
            genre ILIKE '%' || TRIM(p_genre) || '%'
        END
      )
    )
  ),
  total_count AS (
    SELECT COUNT(*)::BIGINT AS cnt FROM grouped_shows
  ),
  paged_shows AS (
    SELECT normalized_show_key
    FROM grouped_shows
    ORDER BY latest_created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 24), 1), 48)
    OFFSET GREATEST(COALESCE(p_offset, 0), 0)
  ),
  selected_episodes AS (
    SELECT sr.*
    FROM series_rows sr
    INNER JOIN paged_shows ps
      ON ps.normalized_show_key = sr.normalized_show_key
  )
  SELECT jsonb_build_object(
    'total', (SELECT cnt FROM total_count),
    'items', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', se.id,
            'created_at', se.created_at,
            'updated_at', se.updated_at,
            'title', se.title,
            'image_url', se.image_url,
            'genre', se.genre,
            'rating', se.rating,
            'year', se.year,
            'season', se.season,
            'episode', se.episode,
            'download_count', se.download_count,
            'has_telegram', se.has_telegram
          )
          ORDER BY se.created_at DESC, se.id DESC
        )
        FROM selected_episodes se
      ),
      '[]'::jsonb
    )
  );
$$;

-- 3. Bounded Search RPC for /search (Searches full DB on server, returns lightweight top matches)
CREATE OR REPLACE FUNCTION public.search_catalog_subtitles(
  p_query TEXT DEFAULT NULL,
  p_type TEXT DEFAULT 'all',
  p_movie_limit INTEGER DEFAULT 48,
  p_series_limit INTEGER DEFAULT 24
)
RETURNS SETOF JSONB
LANGUAGE sql
STABLE
SET pg_trgm.similarity_threshold = 0.12
SET pg_trgm.word_similarity_threshold = 0.20
AS $$
  WITH normalized AS (
    SELECT
      s.id,
      s.created_at,
      s.updated_at,
      s.title,
      s.image_url,
      s.genre,
      s.description,
      s.metatags,
      s.rating,
      s.year,
      s.season,
      s.episode,
      s.download_count,
      s.has_telegram,
      CASE
        WHEN (s.season IS NOT NULL AND s.episode IS NOT NULL) THEN true
        WHEN LOWER(COALESCE(s.genre, '')) LIKE '%movie%' THEN false
        WHEN s.title ~* '^.*[[:space:]._-]*[Ss][0-9]{1,2}[[:space:]._-]*[Ee][0-9]{1,3}([[:space:]._-]+.*)?$' THEN true
        WHEN s.title ~* '^.*[[:space:]._-]+Season[[:space:]._-]?[0-9]{1,2}[[:space:]._-]+Episode[[:space:]._-]?[0-9]{1,3}([[:space:]._-]+.*)?$' THEN true
        WHEN s.title ~* '^.*[[:space:]._-]+[0-9]{1,2}x[0-9]{1,3}([[:space:]._-]+.*)?$' THEN true
        WHEN s.title ~* '^.*[[:space:]._-]+(Episode|Epi|Ep)[[:space:]._-]?[0-9]{1,3}([[:space:]._-]+.*)?$' THEN true
        ELSE false
      END AS is_series,
      CASE
        WHEN NULLIF(TRIM(p_query), '') IS NULL THEN 0::REAL
        ELSE GREATEST(
          similarity(s.title, TRIM(p_query)),
          word_similarity(TRIM(p_query), s.title)
        )
      END AS search_score,
      LOWER(
        TRIM(
          REGEXP_REPLACE(
            REGEXP_REPLACE(
              TRIM(
                REGEXP_REPLACE(
                  REGEXP_REPLACE(
                    REGEXP_REPLACE(
                      REGEXP_REPLACE(
                        LOWER(COALESCE(s.title, '')),
                        '[[:space:]._-]*[Ss][0-9]{1,2}[[:space:]._-]*[Ee][0-9]{1,3}([[:space:]._-]+.*)?$',
                        '',
                        1, 0, 'i'
                      ),
                      '[[:space:]._-]+Season[[:space:]._-]?[0-9]{1,2}[[:space:]._-]+Episode[[:space:]._-]?[0-9]{1,3}([[:space:]._-]+.*)?$',
                      '',
                      1, 0, 'i'
                    ),
                    '[[:space:]._-]+[0-9]{1,2}x[0-9]{1,3}([[:space:]._-]+.*)?$',
                    '',
                    1, 0, 'i'
                  ),
                  '[[:space:]._-]+(Episode|Epi|Ep)[[:space:]._-]?[0-9]{1,3}([[:space:]._-]+.*)?$',
                  '',
                  1, 0, 'i'
                )
              ),
              '[._]+',
              ' ',
              'g'
            ),
            '[[:space:]]+',
            ' ',
            'g'
          )
        )
      ) AS normalized_show_key
    FROM public.subtitles s
  ),
  filtered AS (
    SELECT *
    FROM normalized
    WHERE
      (
        NULLIF(TRIM(p_query), '') IS NULL
        OR title ILIKE '%' || TRIM(p_query) || '%'
        OR title % TRIM(p_query)
        OR TRIM(p_query) <% title
        OR COALESCE(description, '') ILIKE '%' || TRIM(p_query) || '%'
        OR COALESCE(metatags, '') ILIKE '%' || TRIM(p_query) || '%'
        OR COALESCE(genre, '') ILIKE '%' || TRIM(p_query) || '%'
        OR COALESCE(year::TEXT, '') ILIKE '%' || TRIM(p_query) || '%'
      )
      AND (
        COALESCE(p_type, 'all') = 'all'
        OR (p_type = 'series' AND is_series)
        OR (p_type = 'movie' AND NOT is_series)
      )
  ),
  selected_movies AS (
    SELECT id
    FROM filtered
    WHERE NOT is_series
      AND COALESCE(p_type, 'all') IN ('all', 'movie')
    ORDER BY search_score DESC, created_at DESC
    LIMIT LEAST(GREATEST(COALESCE(p_movie_limit, 48), 0), 60)
  ),
  selected_series AS (
    SELECT normalized_show_key
    FROM filtered
    WHERE is_series
      AND NULLIF(normalized_show_key, '') IS NOT NULL
      AND COALESCE(p_type, 'all') IN ('all', 'series')
    GROUP BY normalized_show_key
    ORDER BY MAX(search_score) DESC, MAX(created_at) DESC
    LIMIT LEAST(GREATEST(COALESCE(p_series_limit, 24), 0), 36)
  ),
  selected_rows AS (
    SELECT n.*
    FROM normalized n
    INNER JOIN selected_series ss
      ON ss.normalized_show_key = n.normalized_show_key

    UNION ALL

    SELECT n.*
    FROM normalized n
    INNER JOIN selected_movies sm
      ON sm.id = n.id
  )
  SELECT jsonb_build_object(
    'id', id,
    'created_at', created_at,
    'updated_at', updated_at,
    'title', title,
    'image_url', image_url,
    'genre', genre,
    'rating', rating,
    'year', year,
    'season', season,
    'episode', episode,
    'download_count', download_count,
    'has_telegram', has_telegram
  )
  FROM selected_rows
  ORDER BY search_score DESC, created_at DESC;
$$;

GRANT EXECUTE ON FUNCTION public.get_catalog_movies_page(TEXT, INTEGER, INTEGER)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_catalog_series_page(TEXT, INTEGER, INTEGER)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.search_catalog_subtitles(TEXT, TEXT, INTEGER, INTEGER)
  TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
