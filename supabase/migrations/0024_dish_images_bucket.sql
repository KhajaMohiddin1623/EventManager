-- Public bucket for uploaded and AI-generated dish photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('dish-images', 'dish-images', true)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'dish_images_public_read'
  ) THEN
    CREATE POLICY dish_images_public_read
      ON storage.objects FOR SELECT
      USING (bucket_id = 'dish-images');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'dish_images_auth_insert'
  ) THEN
    CREATE POLICY dish_images_auth_insert
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'dish-images');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'dish_images_auth_update'
  ) THEN
    CREATE POLICY dish_images_auth_update
      ON storage.objects FOR UPDATE TO authenticated
      USING (bucket_id = 'dish-images');
  END IF;
END $$;
