CREATE OR REPLACE FUNCTION public.cms_validate_site_access(payload jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old jsonb; before_page jsonb; after_page jsonb; i integer; role text; area text;
BEGIN
 role:=public.cms_current_role()::text;
 IF role IS NULL OR role='viewer' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT published INTO old FROM public.cms_documents WHERE key='site';
 IF jsonb_typeof(payload->'pages') IS DISTINCT FROM 'array' OR jsonb_typeof(payload->'home') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Invalid site document'; END IF;
 IF jsonb_array_length(payload->'pages')<jsonb_array_length(old->'pages') THEN RAISE EXCEPTION 'Keep page records; mark deleted instead of removing them'; END IF;
 FOR i IN 0..jsonb_array_length(payload->'pages')-1 LOOP
  before_page:=old->'pages'->i; after_page:=payload->'pages'->i;
  IF before_page IS NOT NULL AND (before_page->>'slug' IS DISTINCT FROM after_page->>'slug' OR before_page->>'kind' IS DISTINCT FROM after_page->>'kind') THEN RAISE EXCEPTION 'Page identity is immutable; use display ordering instead'; END IF;
  IF before_page IS DISTINCT FROM after_page AND role<>'super_admin' THEN
   area:=public.cms_page_area(after_page->>'kind',after_page->>'slug');
   IF NOT public.cms_has_perm(area) THEN RAISE EXCEPTION 'Forbidden'; END IF;
   IF before_page IS NULL AND NOT public.cms_has_perm('add_content') THEN RAISE EXCEPTION 'Forbidden'; END IF;
   IF (coalesce((after_page->>'deleted')::boolean,false) AND NOT coalesce((before_page->>'deleted')::boolean,false)) OR jsonb_array_length(coalesce(after_page->'nodes','[]'::jsonb))<jsonb_array_length(coalesce(before_page->'nodes','[]'::jsonb)) THEN
    IF NOT public.cms_has_perm('delete_content') THEN RAISE EXCEPTION 'Forbidden'; END IF;
   END IF;
  END IF;
 END LOOP;
 IF role<>'super_admin' AND (old-'pages') IS DISTINCT FROM (payload-'pages') AND NOT public.cms_has_perm('edit_home') THEN RAISE EXCEPTION 'Forbidden'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.cms_validate_site_access(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_validate_site_access(jsonb) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.cms_save_draft(k text,payload jsonb,expected_revision integer DEFAULT 0)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r integer;
BEGIN
 IF NOT public.cms_can_edit(k) THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(k));
 IF k='site' THEN PERFORM public.cms_validate_site_access(payload); END IF;
 SELECT revision INTO r FROM public.cms_drafts WHERE document_key=k FOR UPDATE;
 IF coalesce(r,0)<>expected_revision THEN RAISE EXCEPTION 'Draft changed by another administrator. Reload before saving.'; END IF;
 INSERT INTO public.cms_drafts(document_key,content,revision,updated_by) VALUES(k,payload,1,auth.uid()) ON CONFLICT(document_key) DO UPDATE SET content=EXCLUDED.content,revision=cms_drafts.revision+1,updated_by=auth.uid(),updated_at=now() RETURNING revision INTO r;
 INSERT INTO public.cms_activity(actor_id,action,document_key) VALUES(auth.uid(),'save_draft',k); RETURN r;
END $$;
CREATE OR REPLACE FUNCTION public.cms_publish(k text,expected_revision integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p jsonb;
BEGIN
 IF NOT public.cms_can_edit(k) OR NOT public.cms_has_perm('publish') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext(k));
 SELECT content INTO p FROM public.cms_drafts WHERE document_key=k AND revision=expected_revision FOR UPDATE;
 IF p IS NULL THEN RAISE EXCEPTION 'Save or reload draft before publishing'; END IF;
 IF k='site' THEN PERFORM public.cms_validate_site_access(p); END IF;
 INSERT INTO public.cms_versions(document_key,content,created_by) SELECT key,published,auth.uid() FROM public.cms_documents WHERE key=k;
 UPDATE public.cms_documents SET published=p,updated_at=now() WHERE key=k;
 DELETE FROM public.cms_drafts WHERE document_key=k;
 INSERT INTO public.cms_activity(actor_id,action,document_key) VALUES(auth.uid(),'publish',k);
END $$;
CREATE OR REPLACE FUNCTION public.cms_import_original(payload jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text; v jsonb;
BEGIN
 IF public.cms_current_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Forbidden'; END IF;
 FOR k,v IN SELECT * FROM jsonb_each(payload) LOOP
  IF k NOT IN ('site','push-sell','consultancy','delivery','referral','assets','settings') THEN RAISE EXCEPTION 'Unknown document'; END IF;
  INSERT INTO public.cms_documents(key,title,published) VALUES(k,k,v) ON CONFLICT(key) DO NOTHING;
 END LOOP;
 IF NOT EXISTS(SELECT 1 FROM public.cms_media) THEN
  INSERT INTO public.cms_media(name,url,alt,folder) SELECT key,value->>'url',coalesce(value->>'alt',''),'Original portal' FROM jsonb_each(payload->'assets');
 END IF;
 INSERT INTO public.cms_activity(actor_id,action,detail) VALUES(auth.uid(),'import_original','Imported source content without overwriting existing records');
END $$;