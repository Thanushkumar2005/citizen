DROP POLICY IF EXISTS "Admins can update complaints" ON public.complaints;

CREATE POLICY "Admins can update complaints"
ON public.complaints
FOR UPDATE
TO authenticated
USING (
  (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  OR (SELECT auth.jwt() ->> 'email') = 'admin@example.com'
)
WITH CHECK (
  (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  OR (SELECT auth.jwt() ->> 'email') = 'admin@example.com'
);
