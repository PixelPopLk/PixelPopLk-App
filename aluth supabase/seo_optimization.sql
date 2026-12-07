-- =====================================================================================
-- PixelPopLK — SEO Database Speed & Indexing Optimization (seo fix 1)
-- =====================================================================================
-- උපදෙස් (Instructions):
-- මෙම SQL script එක ඔබේ Supabase Dashboard -> SQL Editor එකට copy-paste කර "RUN" කරන්න.
-- මෙමඟින් Googlebot / SSR පිටු (/content/:id, /episode/:id, /movies, /tv-series,
-- /sitemap.xml) ඉතා වේගයෙන් load වීමට අවශ්‍ය database indexes සාදයි.
-- =====================================================================================

-- 1. Fast catalog pagination & sitemap ordering
CREATE INDEX IF NOT EXISTS idx_subtitles_created_id_desc
  ON public.subtitles (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_subtitles_updated_at_desc
  ON public.subtitles (updated_at DESC);

-- 2. Fast prefix matching for TV series episodes on /content/$id & /episode/$id
CREATE INDEX IF NOT EXISTS idx_subtitles_title_lower_pattern
  ON public.subtitles (lower(title) text_pattern_ops);

-- 3. Fast movie vs series filtering
CREATE INDEX IF NOT EXISTS idx_subtitles_is_movie_created
  ON public.subtitles (created_at DESC, id DESC)
  WHERE season IS NULL AND episode IS NULL;

NOTIFY pgrst, 'reload schema';
