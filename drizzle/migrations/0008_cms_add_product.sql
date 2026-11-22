CREATE OR REPLACE FUNCTION public.cms_add_product(new_page jsonb, group_index integer, link_position integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p jsonb; d jsonb; r text; s text; t text; links jsonb; new_links jsonb; pos integer; n integer;
BEGIN
  r := public.cms_current_role()::text;
  IF r IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF r <> 'super_admin' AND NOT (public.cms_has_perm('edit_product') AND public.cms_has_perm('add_content') AND public.cms_has_perm('publish')) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF new_page IS NULL OR jsonb_typeof(new_page) <> 'object' OR new_page->>'kind' IS DISTINCT FROM 'product' OR jsonb_typeof(new_page->'nodes') <> 'array' THEN
    RAISE EXCEPTION 'Invalid product';
  END IF;
  s := new_page->>'slug'; t := btrim(coalesce(new_page->>'title',''));
  IF s IS NULL OR s !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(s) > 80 THEN RAISE EXCEPTION 'Invalid page address'; END IF;
  IF t = '' OR length(t) > 200 THEN RAISE EXCEPTION 'Product name is required'; END IF;
  IF s IN ('admin','auth','reset-password','accept-invite','api','delivery-charges','delivery-courier-check','acne-free-consultancy','push-sell-offer-campaign','push-sell-offers','special-offer-campaign') THEN
    RAISE EXCEPTION 'This page address is reserved';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('site'));
  SELECT published INTO p FROM public.cms_documents WHERE key = 'site' FOR UPDATE;
  IF p IS NULL THEN RAISE EXCEPTION 'Content not found'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p->'pages') e WHERE e->>'slug' = s) THEN RAISE EXCEPTION 'A page with this address already exists'; END IF;
  IF group_index IS NULL OR group_index < 0 OR group_index >= jsonb_array_length(p->'home'->'productGroups') THEN RAISE EXCEPTION 'Choose a product category'; END IF;
  links := p->'home'->'productGroups'->group_index->'links';
  pos := greatest(0, least(coalesce(link_position, jsonb_array_length(links)), jsonb_array_length(links)));
  new_links := coalesce((SELECT jsonb_agg(e ORDER BY i) FROM jsonb_array_elements(links) WITH ORDINALITY x(e,i) WHERE i <= pos), '[]'::jsonb)
    || jsonb_build_array(jsonb_build_object('label', t, 'href', '/' || s))
    || coalesce((SELECT jsonb_agg(e ORDER BY i) FROM jsonb_array_elements(links) WITH ORDINALITY x(e,i) WHERE i > pos), '[]'::jsonb);
  n := jsonb_array_length(p->'pages');
  p := jsonb_set(p, '{pages}', (p->'pages') || jsonb_build_array(new_page), false);
  p := jsonb_set(p, ARRAY['home','productGroups',group_index::text,'links'], new_links, false);
  UPDATE public.cms_documents SET published = p, updated_at = now() WHERE key = 'site';
  -- Keep an open dashboard draft in step so a later publish cannot drop the new product.
  SELECT content INTO d FROM public.cms_drafts WHERE document_key = 'site' FOR UPDATE;
  IF d IS NOT NULL AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(d->'pages') e WHERE e->>'slug' = s)
     AND (d->'home'->'productGroups'->group_index->'links') IS NOT DISTINCT FROM links THEN
    d := jsonb_set(d, '{pages}', (d->'pages') || jsonb_build_array(new_page), false);
    d := jsonb_set(d, ARRAY['home','productGroups',group_index::text,'links'], new_links, false);
    UPDATE public.cms_drafts SET content = d, revision = revision + 1, updated_at = now() WHERE document_key = 'site';
  END IF;
  INSERT INTO public.cms_changes(document_key, scope, path, label, old_value, new_value, actor_id)
    VALUES ('site', 'home', ARRAY['home','productGroups',group_index::text,'links'], left('Added product: ' || t, 300), links, new_links, auth.uid());
  INSERT INTO public.cms_activity(actor_id, action, document_key, detail) VALUES (auth.uid(), 'add_product', 'site', left(t, 300));
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION public.cms_add_product(jsonb, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_add_product(jsonb, integer, integer) TO authenticated;