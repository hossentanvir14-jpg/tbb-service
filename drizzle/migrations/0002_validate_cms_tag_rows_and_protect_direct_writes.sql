CREATE OR REPLACE FUNCTION public.cms_array_change_permissions(before_value jsonb,after_value jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE key text; item jsonb; i integer;
BEGIN
 IF public.cms_current_role()='super_admin' THEN RETURN; END IF;
 IF jsonb_typeof(before_value)='array' AND jsonb_typeof(after_value)='array' THEN
  IF jsonb_array_length(after_value)>jsonb_array_length(before_value) AND NOT public.cms_has_perm('add_content') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF jsonb_array_length(after_value)<jsonb_array_length(before_value) AND NOT public.cms_has_perm('delete_content') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF jsonb_array_length(after_value)>0 THEN FOR i IN 0..jsonb_array_length(after_value)-1 LOOP
   PERFORM public.cms_array_change_permissions(before_value->i,after_value->i);
  END LOOP; END IF;
 ELSIF jsonb_typeof(after_value)='object' THEN
  FOR key,item IN SELECT * FROM jsonb_each(after_value) LOOP
   PERFORM public.cms_array_change_permissions(before_value->key,item);
  END LOOP;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.cms_array_change_permissions(jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.cms_array_change_permissions(jsonb,jsonb) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.cms_check_tag_content(site jsonb)
RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE page jsonb; node jsonb; row jsonb; category text; name text; definition text; identity text; seen text[]:=ARRAY[]::text[];
BEGIN
 FOR page IN SELECT value FROM jsonb_array_elements(site->'pages') WHERE value->>'slug'='tag-disposition' LOOP
  FOR node IN SELECT value FROM jsonb_array_elements(page->'nodes') WHERE value->>'kind'='table' LOOP
   IF node->'header' IS DISTINCT FROM '["Category","Tag Name","Definition"]'::jsonb THEN RAISE EXCEPTION 'Required tag columns: Category, Tag Name, Definition'; END IF;
   FOR row IN SELECT value FROM jsonb_array_elements(node->'rows') LOOP
    IF jsonb_array_length(row)<>3 THEN RAISE EXCEPTION 'Each tag needs three fields'; END IF;
    SELECT string_agg(segment->>'t','' ORDER BY bi,si) INTO category FROM jsonb_array_elements(row->0) WITH ORDINALITY AS b(block,bi) CROSS JOIN LATERAL jsonb_array_elements(block->'content') WITH ORDINALITY AS s(segment,si);
    SELECT string_agg(segment->>'t','' ORDER BY bi,si) INTO name FROM jsonb_array_elements(row->1) WITH ORDINALITY AS b(block,bi) CROSS JOIN LATERAL jsonb_array_elements(block->'content') WITH ORDINALITY AS s(segment,si);
    SELECT string_agg(segment->>'t','' ORDER BY bi,si) INTO definition FROM jsonb_array_elements(row->2) WITH ORDINALITY AS b(block,bi) CROSS JOIN LATERAL jsonb_array_elements(block->'content') WITH ORDINALITY AS s(segment,si);
    IF length(btrim(coalesce(category,'')))=0 OR length(btrim(coalesce(name,'')))=0 OR length(btrim(coalesce(definition,'')))=0 THEN RAISE EXCEPTION 'Category, Tag Name and Definition are required'; END IF;
    IF length(category)>200 OR length(name)>200 OR length(definition)>10000 THEN RAISE EXCEPTION 'Tag field too long'; END IF;
    identity:=lower(btrim(category))||chr(31)||lower(btrim(name));
    IF identity=ANY(seen) THEN RAISE EXCEPTION 'Duplicate Category and Tag Name'; END IF;
    seen:=array_append(seen,identity);
   END LOOP;
  END LOOP;
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION public.cms_guard_site_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE payload jsonb; previous jsonb; role text; old_tags jsonb; new_tags jsonb;
BEGIN
 IF TG_TABLE_NAME='cms_documents' THEN
  IF NEW.key<>'site' THEN RETURN NEW; END IF;
  payload:=NEW.published; IF TG_OP='UPDATE' THEN previous:=OLD.published; END IF;
 ELSE
  IF NEW.document_key<>'site' THEN RETURN NEW; END IF;
  payload:=NEW.content;
  SELECT published INTO previous FROM public.cms_documents WHERE key='site';
 END IF;
 PERFORM public.cms_check_tag_content(payload);
 IF auth.uid() IS NOT NULL THEN
  PERFORM public.cms_validate_site_access(payload);
  PERFORM public.cms_array_change_permissions(previous,payload);
  SELECT value INTO old_tags FROM jsonb_array_elements(previous->'pages') WHERE value->>'slug'='tag-disposition';
  SELECT value INTO new_tags FROM jsonb_array_elements(payload->'pages') WHERE value->>'slug'='tag-disposition';
  role:=public.cms_current_role()::text;
  IF old_tags IS DISTINCT FROM new_tags AND role NOT IN ('super_admin','content_admin') THEN RAISE EXCEPTION 'Only authorized administrators may change tags'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER cms_documents_guard_site_write BEFORE INSERT OR UPDATE ON public.cms_documents FOR EACH ROW EXECUTE FUNCTION public.cms_guard_site_write();
CREATE TRIGGER cms_drafts_guard_site_write BEFORE INSERT OR UPDATE ON public.cms_drafts FOR EACH ROW EXECUTE FUNCTION public.cms_guard_site_write();
REVOKE ALL ON FUNCTION public.cms_check_tag_content(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.cms_check_tag_content(jsonb) TO authenticated,service_role;