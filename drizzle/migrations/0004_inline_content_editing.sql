CREATE TABLE public.cms_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_key text NOT NULL REFERENCES public.cms_documents(key),
  scope text NOT NULL DEFAULT '',
  path text[] NOT NULL,
  label text NOT NULL DEFAULT '',
  old_value jsonb,
  new_value jsonb,
  actor_id uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX cms_changes_scope_idx ON public.cms_changes(document_key, scope, created_at DESC);
GRANT SELECT ON public.cms_changes TO authenticated;
GRANT ALL ON public.cms_changes TO service_role;
ALTER TABLE public.cms_changes ENABLE ROW LEVEL SECURITY;
CREATE POLICY changes_read ON public.cms_changes FOR SELECT TO authenticated
  USING (public.cms_current_role() IN ('super_admin','content_admin'));

CREATE OR REPLACE FUNCTION public.cms_patch(k text, path text[], expected jsonb, new_value jsonb, scope text, label text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p jsonb; d jsonb; cid uuid;
BEGIN
  IF public.cms_current_role() IS NULL OR public.cms_current_role() = 'editor' OR NOT public.cms_can_edit(k) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF path IS NULL OR array_length(path,1) IS NULL OR new_value IS NULL THEN RAISE EXCEPTION 'Invalid change'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(k));
  SELECT published INTO p FROM public.cms_documents WHERE key = k FOR UPDATE;
  IF p IS NULL THEN RAISE EXCEPTION 'Content not found'; END IF;
  IF (p #> path) IS NULL THEN RAISE EXCEPTION 'This content no longer exists. Reload the page.'; END IF;
  IF (p #> path) IS DISTINCT FROM expected THEN RAISE EXCEPTION 'This content was changed by someone else. Reload the page and try again.'; END IF;
  UPDATE public.cms_documents SET published = jsonb_set(p, path, new_value, false), updated_at = now() WHERE key = k;
  SELECT content INTO d FROM public.cms_drafts WHERE document_key = k FOR UPDATE;
  IF d IS NOT NULL AND (d #> path) IS NOT DISTINCT FROM expected THEN
    UPDATE public.cms_drafts SET content = jsonb_set(d, path, new_value, false), revision = revision + 1, updated_at = now() WHERE document_key = k;
  END IF;
  INSERT INTO public.cms_changes(document_key, scope, path, label, old_value, new_value, actor_id)
    VALUES (k, coalesce(scope,''), path, left(coalesce(label,''),300), expected, new_value, auth.uid()) RETURNING id INTO cid;
  INSERT INTO public.cms_activity(actor_id, action, document_key, detail) VALUES (auth.uid(), 'inline_edit', k, left(coalesce(label,''),300));
  RETURN cid;
END $$;
REVOKE ALL ON FUNCTION public.cms_patch(text, text[], jsonb, jsonb, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_patch(text, text[], jsonb, jsonb, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cms_actor_names()
RETURNS TABLE(id uuid, display_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT p.id, p.display_name FROM public.profiles p
  WHERE public.cms_current_role() IN ('super_admin','content_admin')
    AND (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id)
      OR EXISTS (SELECT 1 FROM public.cms_activity a WHERE a.actor_id = p.id))
$$;
REVOKE ALL ON FUNCTION public.cms_actor_names() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_actor_names() TO authenticated;