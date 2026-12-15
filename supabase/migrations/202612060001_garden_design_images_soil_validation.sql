-- GREENMATE AI: generated Garden Designer images + safer soil pH validation.
-- Run in the SAME Supabase project used by the app's VITE_SUPABASE_URL.

-- Store only the private Storage object path in the design row (never base64 image data).
ALTER TABLE public.garden_designs
  ADD COLUMN IF NOT EXISTS generated_image_path TEXT;

-- Private bucket: each signed-in user can access only their own folder.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'garden-design-images',
  'garden-design-images',
  FALSE,
  10485760,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['image/png', 'image/jpeg', 'image/webp'];

DROP POLICY IF EXISTS "Users read own generated garden images" ON storage.objects;
CREATE POLICY "Users read own generated garden images"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'garden-design-images'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "Users upload own generated garden images" ON storage.objects;
CREATE POLICY "Users upload own generated garden images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'garden-design-images'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

DROP POLICY IF EXISTS "Users delete own generated garden images" ON storage.objects;
CREATE POLICY "Users delete own generated garden images"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'garden-design-images'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);

-- New pH readings are constrained to a practical home-garden range.
-- NOT VALID preserves any historical rows (including old bad readings) while
-- enforcing the rule for all new inserts/updates. The UI also validates this.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'soil_advisor_reports_ph_practical_range_check'
      AND conrelid = 'public.soil_advisor_reports'::regclass
  ) THEN
    ALTER TABLE public.soil_advisor_reports
      ADD CONSTRAINT soil_advisor_reports_ph_practical_range_check
      CHECK (ph_value IS NULL OR (ph_value >= 3.5 AND ph_value <= 9.5))
      NOT VALID;
  END IF;
END $$;

GRANT SELECT, INSERT, DELETE ON storage.objects TO authenticated;
