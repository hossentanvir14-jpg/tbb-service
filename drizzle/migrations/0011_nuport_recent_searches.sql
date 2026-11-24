CREATE TABLE public.nuport_recent_searches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  query text NOT NULL CHECK (length(btrim(query)) BETWEEN 1 AND 60),
  found boolean NOT NULL DEFAULT false,
  status text CHECK (status IS NULL OR length(status) <= 60),
  searched_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nuport_recent_searches_user_idx ON public.nuport_recent_searches (user_id, searched_at DESC);
GRANT SELECT, INSERT, DELETE ON public.nuport_recent_searches TO authenticated;
GRANT ALL ON public.nuport_recent_searches TO service_role;
ALTER TABLE public.nuport_recent_searches ENABLE ROW LEVEL SECURITY;
CREATE POLICY nuport_recent_select ON public.nuport_recent_searches FOR SELECT TO authenticated
  USING (user_id = auth.uid() AND public.cms_current_role() IS NOT NULL);
CREATE POLICY nuport_recent_insert ON public.nuport_recent_searches FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND public.cms_current_role() IS NOT NULL);
CREATE POLICY nuport_recent_delete ON public.nuport_recent_searches FOR DELETE TO authenticated
  USING (user_id = auth.uid());