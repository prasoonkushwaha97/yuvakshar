-- ==========================================
-- Migration 049: Update yuvakshar-media storage bucket to support PDF files up to 100MB
-- ==========================================

-- Update the storage.buckets configuration for yuvakshar-media
-- to allow application/pdf MIME type and increase file size limit to 100 MB (104857600 bytes)
UPDATE storage.buckets
SET 
  file_size_limit = 104857600,
  allowed_mime_types = ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
WHERE id = 'yuvakshar-media';

-- If bucket doesn't exist, insert it with the updated limits
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'yuvakshar-media',
  'yuvakshar-media',
  true,
  104857600,
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 104857600,
  allowed_mime_types = ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'application/pdf'];
