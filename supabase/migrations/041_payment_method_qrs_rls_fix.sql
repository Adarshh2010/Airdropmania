-- Ensure storage bucket exists
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'payment-method-qrs',
  'payment-method-qrs',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Drop existing policies if any
DROP POLICY IF EXISTS "payment_method_qrs_upload_own" ON storage.objects;
DROP POLICY IF EXISTS "payment_method_qrs_update_own" ON storage.objects;
DROP POLICY IF EXISTS "payment_method_qrs_delete_own" ON storage.objects;
DROP POLICY IF EXISTS "payment_method_qrs_read_public" ON storage.objects;

-- Create policies for storage.objects
CREATE POLICY "payment_method_qrs_upload_own"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'payment-method-qrs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "payment_method_qrs_update_own"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'payment-method-qrs'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'payment-method-qrs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "payment_method_qrs_delete_own"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'payment-method-qrs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

CREATE POLICY "payment_method_qrs_read_public"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'payment-method-qrs');
