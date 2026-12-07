-- =====================================================================================
-- PixelPopLK — Security & RLS Hardening (security & bugs fix)
-- =====================================================================================
-- උපදෙස් (Instructions):
-- මෙම SQL script එක ඔබේ Supabase Dashboard -> SQL Editor එකට copy-paste කර "RUN" කරන්න.
-- මෙමඟින් public visitors (anon) ලට raw download_link / telegram_link හෝ admin
-- actions access කරන්න බැරි විදිහට database permissions තහවුරු කරයි.
-- =====================================================================================

-- 1. Subtitles Table: Ensure RLS is enabled & anon only reads safe metadata columns
ALTER TABLE public.subtitles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.subtitles FROM anon;
GRANT SELECT (
  id, created_at, updated_at, title, image_url, genre, description, rating,
  year, season, episode, download_count, metatags, has_telegram
) ON TABLE public.subtitles TO anon;

-- Authenticated admin full access (Make sure public Signups are DISABLED in Supabase Auth!)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.subtitles TO authenticated;

DROP POLICY IF EXISTS "public subtitle catalogue" ON public.subtitles;
CREATE POLICY "public subtitle catalogue"
  ON public.subtitles FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "admin manage subtitles" ON public.subtitles;
CREATE POLICY "admin manage subtitles"
  ON public.subtitles FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- 2. Comments Table: Allow public read & bounded insert; only authenticated admin can delete
ALTER TABLE IF EXISTS public.subtitle_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public read comments" ON public.subtitle_comments;
CREATE POLICY "public read comments"
  ON public.subtitle_comments FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "public insert comments" ON public.subtitle_comments;
CREATE POLICY "public insert comments"
  ON public.subtitle_comments FOR INSERT TO anon, authenticated
  WITH CHECK (
    char_length(trim(author_name)) BETWEEN 1 AND 60
    AND char_length(trim(comment_text)) BETWEEN 1 AND 1000
  );

DROP POLICY IF EXISTS "admin delete comments" ON public.subtitle_comments;
CREATE POLICY "admin delete comments"
  ON public.subtitle_comments FOR DELETE TO authenticated USING (true);

-- 3. Subtitle Requests Table: Public can insert bounded requests; only admin can read/update/delete
ALTER TABLE IF EXISTS public.subtitle_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public insert requests" ON public.subtitle_requests;
CREATE POLICY "public insert requests"
  ON public.subtitle_requests FOR INSERT TO anon, authenticated
  WITH CHECK (char_length(trim(title)) BETWEEN 1 AND 200);

DROP POLICY IF EXISTS "admin manage requests" ON public.subtitle_requests;
CREATE POLICY "admin manage requests"
  ON public.subtitle_requests FOR ALL TO authenticated USING (true) WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
