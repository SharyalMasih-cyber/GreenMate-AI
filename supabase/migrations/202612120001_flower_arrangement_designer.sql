-- GREENMATE AI: persistent AI flower-arrangement designs.
-- Run this migration in the Supabase project connected to the app.

CREATE TABLE IF NOT EXISTS public.flower_arrangement_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  flower_name TEXT NOT NULL,
  palette TEXT NOT NULL,
  style TEXT NOT NULL,
  occasion TEXT NOT NULL,
  container TEXT NOT NULL,
  notes TEXT,
  prompt TEXT NOT NULL,
  image_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.flower_arrangement_designs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users manage their own flower arrangement designs" ON public.flower_arrangement_designs;
CREATE POLICY "Users manage their own flower arrangement designs"
ON public.flower_arrangement_designs
FOR ALL TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.flower_arrangement_designs TO authenticated;

-- Reuse the existing private bucket and its user-folder storage policies.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('garden-design-images', 'garden-design-images', FALSE, 10485760,
        ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS "Users read own generated garden images" ON storage.objects;
CREATE POLICY "Users read own generated garden images"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'garden-design-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "Users upload own generated garden images" ON storage.objects;
CREATE POLICY "Users upload own generated garden images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'garden-design-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

DROP POLICY IF EXISTS "Users delete own generated garden images" ON storage.objects;
CREATE POLICY "Users delete own generated garden images"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'garden-design-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

GRANT SELECT, INSERT, DELETE ON storage.objects TO authenticated;
