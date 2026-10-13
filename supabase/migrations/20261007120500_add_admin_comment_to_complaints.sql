ALTER TABLE public.complaints
  ADD COLUMN IF NOT EXISTS admin_comment text,
  ADD COLUMN IF NOT EXISTS admin_comment_updated_at timestamptz;
