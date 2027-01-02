-- Server-side aggregation RPC for Admin Download Analytics.
-- Replaces client-side fetching of raw download_events rows (which PostgREST
-- caps at 1,000 rows per request) with SQL COUNT(*)/SUM() aggregation so
-- Today, Last 7 Days, Charts, Trending, and Lifetime totals stay exact at any scale.
--
-- Security: SECURITY INVOKER so RLS policies on public.download_events and
-- public.subtitles remain fully enforced (only the admin owner UID can read
-- download_events).

CREATE OR REPLACE FUNCTION public.get_admin_download_analytics(
  p_tz text DEFAULT 'Asia/Colombo',
  p_trending_period text DEFAULT 'today'
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $function$
DECLARE
  v_tz text := 'Asia/Colombo';
  v_period text := lower(coalesce(p_trending_period, 'today'));
  v_now timestamptz := now();
  v_local_today date;
  v_start_today timestamptz;
  v_start_week timestamptz;
  v_start_14d timestamptz;
  v_start_30d timestamptz;
  v_trending_start timestamptz;
  v_result jsonb;
BEGIN
  -- Validate timezone name safely; fall back to Asia/Colombo if invalid.
  IF p_tz IS NOT NULL AND EXISTS (
    SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = p_tz
  ) THEN
    v_tz := p_tz;
  END IF;

  IF v_period NOT IN ('today', 'week', 'month') THEN
    v_period := 'today';
  END IF;

  v_local_today := (v_now AT TIME ZONE v_tz)::date;
  v_start_today := v_local_today::timestamp AT TIME ZONE v_tz;
  v_start_week := (v_local_today - 6)::timestamp AT TIME ZONE v_tz;
  v_start_14d := (v_local_today - 13)::timestamp AT TIME ZONE v_tz;
  v_start_30d := v_now - interval '30 days';

  v_trending_start := CASE v_period
    WHEN 'today' THEN v_start_today
    WHEN 'week' THEN v_start_week
    ELSE (v_local_today - 29)::timestamp AT TIME ZONE v_tz
  END;

  WITH
  -- 1. Lifetime totals across ALL subtitles (not capped by PostgREST 1,000-row limit)
  lifetime AS (
    SELECT
      coalesce(sum(coalesce(s.direct_downloads, 0)), 0)::bigint AS total_direct_all_time,
      coalesce(sum(coalesce(s.telegram_downloads, 0)), 0)::bigint AS total_telegram_all_time,
      coalesce(sum(coalesce(s.direct_downloads, 0)) FILTER (WHERE s.season IS NULL AND s.episode IS NULL), 0)::bigint AS movie_direct_all,
      coalesce(sum(coalesce(s.telegram_downloads, 0)) FILTER (WHERE s.season IS NULL AND s.episode IS NULL), 0)::bigint AS movie_tg_all,
      count(*) FILTER (WHERE s.season IS NULL AND s.episode IS NULL)::bigint AS movie_count,
      coalesce(sum(coalesce(s.direct_downloads, 0)) FILTER (WHERE s.season IS NOT NULL OR s.episode IS NOT NULL), 0)::bigint AS tv_direct_all,
      coalesce(sum(coalesce(s.telegram_downloads, 0)) FILTER (WHERE s.season IS NOT NULL OR s.episode IS NOT NULL), 0)::bigint AS tv_tg_all,
      count(*) FILTER (WHERE s.season IS NOT NULL OR s.episode IS NOT NULL)::bigint AS tv_episode_count,
      count(DISTINCT s.series_id) FILTER (WHERE s.series_id IS NOT NULL AND (s.season IS NOT NULL OR s.episode IS NOT NULL))::bigint AS tv_series_count,
      count(*)::bigint AS total_titles
    FROM public.subtitles s
  ),
  -- 2. Today & Last 7 Days totals from download_events
  period_totals AS (
    SELECT
      count(*) FILTER (WHERE e.downloaded_at >= v_start_today AND coalesce(e.variant, 'direct') <> 'telegram')::bigint AS today_direct,
      count(*) FILTER (WHERE e.downloaded_at >= v_start_today AND e.variant = 'telegram')::bigint AS today_telegram,
      count(*) FILTER (WHERE e.downloaded_at >= v_start_today)::bigint AS today_total,
      count(*) FILTER (WHERE e.downloaded_at >= v_start_week AND coalesce(e.variant, 'direct') <> 'telegram')::bigint AS week_direct,
      count(*) FILTER (WHERE e.downloaded_at >= v_start_week AND e.variant = 'telegram')::bigint AS week_telegram,
      count(*) FILTER (WHERE e.downloaded_at >= v_start_week)::bigint AS week_total
    FROM public.download_events e
    WHERE e.downloaded_at >= v_start_week
  ),
  -- 3. Daily stacked bar chart (last 14 days, zero-filled)
  daily_series AS (
    SELECT generate_series(v_local_today - 13, v_local_today, interval '1 day')::date AS day
  ),
  daily_agg AS (
    SELECT
      (e.downloaded_at AT TIME ZONE v_tz)::date AS day,
      count(*) FILTER (WHERE coalesce(e.variant, 'direct') <> 'telegram')::bigint AS direct,
      count(*) FILTER (WHERE e.variant = 'telegram')::bigint AS telegram,
      count(*)::bigint AS total
    FROM public.download_events e
    WHERE e.downloaded_at >= v_start_14d
    GROUP BY 1
  ),
  daily_chart AS (
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'date', to_char(ds.day, 'YYYY-MM-DD'),
          'direct', coalesce(da.direct, 0),
          'telegram', coalesce(da.telegram, 0),
          'total', coalesce(da.total, 0)
        )
        ORDER BY ds.day
      ),
      '[]'::jsonb
    ) AS data
    FROM daily_series ds
    LEFT JOIN daily_agg da ON da.day = ds.day
  ),
  -- 4. Hourly distribution across last 30 days (zero-filled 00..23)
  hours AS (
    SELECT generate_series(0, 23) AS hr
  ),
  hourly_agg AS (
    SELECT
      extract(hour FROM (e.downloaded_at AT TIME ZONE v_tz))::int AS hr,
      count(*) FILTER (WHERE coalesce(e.variant, 'direct') <> 'telegram')::bigint AS direct,
      count(*) FILTER (WHERE e.variant = 'telegram')::bigint AS telegram,
      count(*)::bigint AS total
    FROM public.download_events e
    WHERE e.downloaded_at >= v_start_30d
    GROUP BY 1
  ),
  hourly_chart AS (
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'hour', lpad(h.hr::text, 2, '0') || ':00',
          'direct', coalesce(ha.direct, 0),
          'telegram', coalesce(ha.telegram, 0),
          'total', coalesce(ha.total, 0)
        )
        ORDER BY h.hr
      ),
      '[]'::jsonb
    ) AS data
    FROM hours h
    LEFT JOIN hourly_agg ha ON ha.hr = h.hr
  ),
  -- 5. Recent Live Feed (latest 15 events)
  recent_feed AS (
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'subtitle_id', rf.subtitle_id,
          'title', rf.title,
          'variant', rf.variant,
          'downloaded_at', rf.downloaded_at
        )
        ORDER BY rf.downloaded_at DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT
        e.subtitle_id,
        coalesce(s.title, 'Subtitle #' || e.subtitle_id::text) AS title,
        CASE WHEN e.variant = 'telegram' THEN 'telegram' ELSE 'direct' END AS variant,
        e.downloaded_at
      FROM public.download_events e
      LEFT JOIN public.subtitles s ON s.id = e.subtitle_id
      ORDER BY e.downloaded_at DESC
      LIMIT 15
    ) rf
  ),
  -- 6. Trending aggregation for selected period (no 1,000-row cap)
  trending_raw AS (
    SELECT
      e.subtitle_id,
      count(*) FILTER (WHERE coalesce(e.variant, 'direct') <> 'telegram')::bigint AS direct,
      count(*) FILTER (WHERE e.variant = 'telegram')::bigint AS telegram,
      count(*)::bigint AS total
    FROM public.download_events e
    WHERE e.downloaded_at >= v_trending_start
      AND e.downloaded_at <= v_now
    GROUP BY e.subtitle_id
  ),
  trending_movies AS (
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'title', coalesce(s.title, 'Movie #' || s.id::text),
          'direct', tr.direct,
          'telegram', tr.telegram,
          'total', tr.total
        )
        ORDER BY tr.total DESC, s.id DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM trending_raw tr
    JOIN public.subtitles s ON s.id = tr.subtitle_id
    WHERE s.season IS NULL AND s.episode IS NULL
  ),
  trending_episodes AS (
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', s.id,
          'title', coalesce(s.title, 'Episode #' || s.id::text),
          'season', s.season,
          'episode', s.episode,
          'direct', tr.direct,
          'telegram', tr.telegram,
          'total', tr.total
        )
        ORDER BY tr.total DESC, s.id DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM trending_raw tr
    JOIN public.subtitles s ON s.id = tr.subtitle_id
    WHERE s.season IS NOT NULL OR s.episode IS NOT NULL
  ),
  series_ep_counts AS (
    SELECT
      s.series_id,
      count(*)::bigint AS episodes_count,
      min(s.id)::bigint AS canonical_subtitle_id
    FROM public.subtitles s
    WHERE s.series_id IS NOT NULL
      AND (s.season IS NOT NULL OR s.episode IS NOT NULL)
    GROUP BY s.series_id
  ),
  trending_series AS (
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', ts.canonical_subtitle_id,
          'seriesId', ts.series_id,
          'showName', ts.show_name,
          'episodesCount', ts.episodes_count,
          'direct', ts.direct,
          'telegram', ts.telegram,
          'total', ts.total
        )
        ORDER BY ts.total DESC, ts.series_id DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT
        s.series_id,
        coalesce(sec.canonical_subtitle_id, min(s.id))::bigint AS canonical_subtitle_id,
        coalesce(sr.title, 'Series #' || s.series_id::text) AS show_name,
        coalesce(sec.episodes_count, 0)::bigint AS episodes_count,
        sum(tr.direct)::bigint AS direct,
        sum(tr.telegram)::bigint AS telegram,
        sum(tr.total)::bigint AS total
      FROM trending_raw tr
      JOIN public.subtitles s ON s.id = tr.subtitle_id
      LEFT JOIN public.series sr ON sr.id = s.series_id
      LEFT JOIN series_ep_counts sec ON sec.series_id = s.series_id
      WHERE s.series_id IS NOT NULL
        AND (s.season IS NOT NULL OR s.episode IS NOT NULL)
      GROUP BY s.series_id, sr.title, sec.episodes_count, sec.canonical_subtitle_id
    ) ts
  )
  SELECT jsonb_build_object(
    'lifetime', jsonb_build_object(
      'totalDirectAllTime', l.total_direct_all_time,
      'totalTelegramAllTime', l.total_telegram_all_time,
      'totalAllTime', l.total_direct_all_time + l.total_telegram_all_time,
      'movieDirectAll', l.movie_direct_all,
      'movieTgAll', l.movie_tg_all,
      'movieTotalAll', l.movie_direct_all + l.movie_tg_all,
      'movieCount', l.movie_count,
      'tvDirectAll', l.tv_direct_all,
      'tvTgAll', l.tv_tg_all,
      'tvTotalAll', l.tv_direct_all + l.tv_tg_all,
      'tvEpisodeCount', l.tv_episode_count,
      'tvSeriesCount', l.tv_series_count,
      'totalTitles', l.total_titles
    ),
    'today', jsonb_build_object(
      'direct', pt.today_direct,
      'telegram', pt.today_telegram,
      'total', pt.today_total
    ),
    'week', jsonb_build_object(
      'direct', pt.week_direct,
      'telegram', pt.week_telegram,
      'total', pt.week_total
    ),
    'dailyChartData', dc.data,
    'hourlyCounts', hc.data,
    'recentFeed', rf.data,
    'trending', jsonb_build_object(
      'periodStart', v_trending_start,
      'movies', tm.data,
      'episodes', te.data,
      'series', ts.data
    )
  )
  INTO v_result
  FROM lifetime l
  CROSS JOIN period_totals pt
  CROSS JOIN daily_chart dc
  CROSS JOIN hourly_chart hc
  CROSS JOIN recent_feed rf
  CROSS JOIN trending_movies tm
  CROSS JOIN trending_episodes te
  CROSS JOIN trending_series ts;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_admin_download_analytics(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_download_analytics(text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
