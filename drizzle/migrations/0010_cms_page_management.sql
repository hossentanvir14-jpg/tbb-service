CREATE OR REPLACE FUNCTION public.cms_page_area(kind text, s text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE WHEN s = 'special-offer-campaign' THEN 'edit_upsell'
    WHEN kind = 'product' THEN 'edit_product' WHEN kind = 'faq' THEN 'edit_faq'
    WHEN kind IN ('sop','guideline') THEN 'edit_scripts' ELSE 'edit_messages' END
$$;
REVOKE ALL ON FUNCTION public.cms_page_area(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_page_area(text, text) TO authenticated;

-- Removes every Home link to a page, then (unless section = 'none') inserts one link at the chosen place.
CREATE OR REPLACE FUNCTION public.cms_link_page(doc jsonb, s text, t text, section text, gi integer, pos integer, new_group text)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path TO 'public' AS $$
DECLARE href text := '/' || s; sec text; i integer; links jsonb; label text := t; old jsonb; target text[]; n integer;
BEGIN
  FOREACH sec IN ARRAY ARRAY['productGroups','faqGroups'] LOOP
    FOR i IN 0 .. coalesce(jsonb_array_length(doc->'home'->sec), 0) - 1 LOOP
      links := doc->'home'->sec->i->'links';
      old := (SELECT e FROM jsonb_array_elements(links) e WHERE e->>'href' = href LIMIT 1);
      IF old IS NOT NULL THEN label := coalesce(old->>'label', label); END IF;
      doc := jsonb_set(doc, ARRAY['home',sec,i::text,'links'], coalesce((SELECT jsonb_agg(e ORDER BY o) FROM jsonb_array_elements(links) WITH ORDINALITY x(e,o) WHERE e->>'href' <> href), '[]'::jsonb), false);
    END LOOP;
  END LOOP;
  links := doc->'home'->'resources';
  old := (SELECT e FROM jsonb_array_elements(links) e WHERE e->>'href' = href LIMIT 1);
  IF old IS NOT NULL THEN label := coalesce(old->>'label', label); END IF;
  doc := jsonb_set(doc, ARRAY['home','resources'], coalesce((SELECT jsonb_agg(e ORDER BY o) FROM jsonb_array_elements(links) WITH ORDINALITY x(e,o) WHERE e->>'href' <> href), '[]'::jsonb), false);
  IF section IS NULL OR section = 'none' THEN RETURN doc; END IF;
  IF section IN ('newFaqGroup','newProductGroup') THEN
    sec := CASE section WHEN 'newFaqGroup' THEN 'faqGroups' ELSE 'productGroups' END;
    IF btrim(coalesce(new_group,'')) = '' OR length(new_group) > 100 THEN RAISE EXCEPTION 'Category name is required'; END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(doc->'home'->sec) g WHERE lower(g->>'label') = lower(btrim(new_group))) THEN RAISE EXCEPTION 'This category already exists'; END IF;
    doc := jsonb_set(doc, ARRAY['home',sec], (doc->'home'->sec) || jsonb_build_array(jsonb_build_object('label', btrim(new_group), 'links', '[]'::jsonb)), false);
    gi := jsonb_array_length(doc->'home'->sec) - 1;
  ELSIF section IN ('productGroups','faqGroups') THEN
    sec := section;
    IF gi IS NULL OR gi < 0 OR gi >= jsonb_array_length(doc->'home'->sec) THEN RAISE EXCEPTION 'Choose a category'; END IF;
  ELSIF section = 'resources' THEN sec := NULL;
  ELSE RAISE EXCEPTION 'Choose a category';
  END IF;
  target := CASE WHEN sec IS NULL THEN ARRAY['home','resources'] ELSE ARRAY['home',sec,gi::text,'links'] END;
  links := doc #> target;
  n := jsonb_array_length(links);
  pos := greatest(0, least(coalesce(pos, n), n));
  doc := jsonb_set(doc, target,
    coalesce((SELECT jsonb_agg(e ORDER BY o) FROM jsonb_array_elements(links) WITH ORDINALITY x(e,o) WHERE o <= pos), '[]'::jsonb)
    || jsonb_build_array(jsonb_build_object('label', label, 'href', href))
    || coalesce((SELECT jsonb_agg(e ORDER BY o) FROM jsonb_array_elements(links) WITH ORDINALITY x(e,o) WHERE o > pos), '[]'::jsonb), false);
  RETURN doc;
END $$;
REVOKE ALL ON FUNCTION public.cms_link_page(jsonb, text, text, text, integer, integer, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.cms_create_page(new_page jsonb, section text, group_index integer, link_position integer, new_group text, action text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p jsonb; old jsonb; d jsonb; r text; s text; t text; k text; n integer;
BEGIN
  r := public.cms_current_role()::text;
  IF r IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF new_page IS NULL OR jsonb_typeof(new_page) <> 'object' OR jsonb_typeof(new_page->'nodes') <> 'array' THEN RAISE EXCEPTION 'Invalid page'; END IF;
  k := new_page->>'kind'; s := new_page->>'slug'; t := btrim(coalesce(new_page->>'title',''));
  IF k IS NULL OR k NOT IN ('product','faq','sop','guideline','offer','resource','gallery') THEN RAISE EXCEPTION 'Invalid page type'; END IF;
  IF r <> 'super_admin' AND NOT (public.cms_has_perm(public.cms_page_area(k, s)) AND public.cms_has_perm('add_content') AND public.cms_has_perm('publish')) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF section IN ('newFaqGroup','newProductGroup') AND r <> 'super_admin' AND NOT public.cms_has_perm('edit_home') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF s IS NULL OR s !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(s) > 80 THEN RAISE EXCEPTION 'Invalid page address'; END IF;
  IF t = '' OR length(t) > 200 THEN RAISE EXCEPTION 'Page title is required'; END IF;
  IF s IN ('admin','auth','reset-password','accept-invite','api','delivery-charges','delivery-courier-check','acne-free-consultancy','push-sell-offer-campaign','push-sell-offers','special-offer-campaign','referral-campaign') THEN RAISE EXCEPTION 'This page address is reserved'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('site'));
  SELECT published INTO p FROM public.cms_documents WHERE key = 'site' FOR UPDATE;
  IF p IS NULL THEN RAISE EXCEPTION 'Content not found'; END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(p->'pages') e WHERE e->>'slug' = s) THEN RAISE EXCEPTION 'A page with this address already exists'; END IF;
  old := p;
  n := jsonb_array_length(p->'pages');
  p := jsonb_set(p, '{pages}', (p->'pages') || jsonb_build_array(new_page), false);
  p := public.cms_link_page(p, s, t, section, group_index, link_position, new_group);
  SELECT content INTO d FROM public.cms_drafts WHERE document_key = 'site' FOR UPDATE;
  IF d IS NOT NULL THEN
    IF (d->'home') IS DISTINCT FROM (old->'home') OR jsonb_array_length(d->'pages') <> n THEN
      RAISE EXCEPTION 'An unpublished dashboard draft of the pages is open. Publish or discard it in Content Management first.';
    END IF;
    d := jsonb_set(jsonb_set(d, '{pages}', (d->'pages') || jsonb_build_array(new_page), false), '{home}', p->'home', false);
    UPDATE public.cms_drafts SET content = d, revision = revision + 1, updated_at = now() WHERE document_key = 'site';
  END IF;
  UPDATE public.cms_documents SET published = p, updated_at = now() WHERE key = 'site';
  INSERT INTO public.cms_changes(document_key, scope, path, label, old_value, new_value, actor_id)
    VALUES ('site', s, ARRAY['pages', n::text], left(CASE WHEN action = 'duplicate' THEN 'Duplicated page: ' ELSE 'Created page: ' END || t, 300), NULL, new_page, auth.uid());
  INSERT INTO public.cms_activity(actor_id, action, document_key, detail) VALUES (auth.uid(), CASE WHEN action = 'duplicate' THEN 'duplicate_page' ELSE 'create_page' END, 'site', left(t, 300));
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.cms_create_page(jsonb, text, integer, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_create_page(jsonb, text, integer, integer, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cms_place_page(page_slug text, section text, group_index integer, link_position integer, new_group text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p jsonb; old jsonb; d jsonb; r text; pg jsonb;
BEGIN
  r := public.cms_current_role()::text;
  IF r IS NULL OR (r <> 'super_admin' AND NOT (public.cms_has_perm('edit_home') AND public.cms_has_perm('publish'))) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('site'));
  SELECT published INTO p FROM public.cms_documents WHERE key = 'site' FOR UPDATE;
  pg := (SELECT e FROM jsonb_array_elements(p->'pages') e WHERE e->>'slug' = page_slug LIMIT 1);
  IF pg IS NULL THEN RAISE EXCEPTION 'Page not found'; END IF;
  old := p;
  p := public.cms_link_page(p, page_slug, pg->>'title', section, group_index, link_position, new_group);
  IF (p->'home') IS NOT DISTINCT FROM (old->'home') THEN RETURN; END IF;
  SELECT content INTO d FROM public.cms_drafts WHERE document_key = 'site' FOR UPDATE;
  IF d IS NOT NULL THEN
    IF (d->'home') IS DISTINCT FROM (old->'home') THEN RAISE EXCEPTION 'An unpublished dashboard draft of the pages is open. Publish or discard it in Content Management first.'; END IF;
    UPDATE public.cms_drafts SET content = jsonb_set(d, '{home}', p->'home', false), revision = revision + 1, updated_at = now() WHERE document_key = 'site';
  END IF;
  UPDATE public.cms_documents SET published = p, updated_at = now() WHERE key = 'site';
  INSERT INTO public.cms_changes(document_key, scope, path, label, old_value, new_value, actor_id)
    VALUES ('site', 'home', ARRAY['home'], left('Moved page: ' || (pg->>'title'), 300), old->'home', p->'home', auth.uid());
  INSERT INTO public.cms_activity(actor_id, action, document_key, detail) VALUES (auth.uid(), 'move_page', 'site', left(pg->>'title', 300));
END $$;
REVOKE ALL ON FUNCTION public.cms_place_page(text, text, integer, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_place_page(text, text, integer, integer, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.cms_delete_page(page_slug text, do_restore boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p jsonb; old jsonb; d jsonb; r text; pg jsonb; np jsonb; idx integer; loc jsonb; sec text; i integer; o integer;
BEGIN
  r := public.cms_current_role()::text;
  IF r IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF page_slug = 'special-offer-campaign' THEN RAISE EXCEPTION 'This page belongs to the Up-Sell campaign and can''t be deleted'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('site'));
  SELECT published INTO p FROM public.cms_documents WHERE key = 'site' FOR UPDATE;
  SELECT e, (x.o - 1)::int INTO pg, idx FROM jsonb_array_elements(p->'pages') WITH ORDINALITY x(e,o) WHERE e->>'slug' = page_slug LIMIT 1;
  IF pg IS NULL THEN RAISE EXCEPTION 'Page not found'; END IF;
  IF r <> 'super_admin' AND NOT (public.cms_has_perm(public.cms_page_area(pg->>'kind', page_slug)) AND public.cms_has_perm('publish')
     AND public.cms_has_perm(CASE WHEN do_restore THEN 'add_content' ELSE 'delete_content' END)) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  old := p;
  IF NOT do_restore THEN
    IF (pg->>'deleted') = 'true' THEN RAISE EXCEPTION 'This page is already deleted'; END IF;
    FOREACH sec IN ARRAY ARRAY['productGroups','faqGroups'] LOOP
      IF loc IS NULL THEN
        FOR i IN 0 .. coalesce(jsonb_array_length(p->'home'->sec), 0) - 1 LOOP
          SELECT (x.o - 1)::int INTO o FROM jsonb_array_elements(p->'home'->sec->i->'links') WITH ORDINALITY x(e,o) WHERE e->>'href' = '/' || page_slug LIMIT 1;
          IF o IS NOT NULL AND loc IS NULL THEN loc := jsonb_build_object('section', sec, 'index', i, 'position', o, 'label', p->'home'->sec->i->'links'->o->>'label'); END IF;
          o := NULL;
        END LOOP;
      END IF;
    END LOOP;
    IF loc IS NULL THEN
      SELECT (x.o - 1)::int INTO o FROM jsonb_array_elements(p->'home'->'resources') WITH ORDINALITY x(e,o) WHERE e->>'href' = '/' || page_slug LIMIT 1;
      IF o IS NOT NULL THEN loc := jsonb_build_object('section', 'resources', 'index', 0, 'position', o, 'label', p->'home'->'resources'->o->>'label'); END IF;
    END IF;
    np := pg || jsonb_build_object('deleted', true, 'hidden', true) || CASE WHEN loc IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('deletedLink', loc) END;
    p := jsonb_set(p, ARRAY['pages', idx::text], np, false);
    p := public.cms_link_page(p, page_slug, pg->>'title', 'none', NULL, NULL, NULL);
  ELSE
    IF coalesce(pg->>'deleted','') <> 'true' THEN RAISE EXCEPTION 'This page is not deleted'; END IF;
    loc := pg->'deletedLink';
    np := (pg - 'deleted' - 'deletedLink') || jsonb_build_object('hidden', true);
    p := jsonb_set(p, ARRAY['pages', idx::text], np, false);
    IF loc IS NOT NULL THEN
      BEGIN
        p := public.cms_link_page(p, page_slug, coalesce(loc->>'label', pg->>'title'), loc->>'section', (loc->>'index')::int, (loc->>'position')::int, NULL);
      EXCEPTION WHEN OTHERS THEN NULL;
      END;
    END IF;
  END IF;
  SELECT content INTO d FROM public.cms_drafts WHERE document_key = 'site' FOR UPDATE;
  IF d IS NOT NULL THEN
    IF (d->'home') IS DISTINCT FROM (old->'home') OR (d->'pages'->idx) IS DISTINCT FROM pg THEN
      RAISE EXCEPTION 'An unpublished dashboard draft of the pages is open. Publish or discard it in Content Management first.';
    END IF;
    d := jsonb_set(jsonb_set(d, ARRAY['pages', idx::text], np, false), '{home}', p->'home', false);
    UPDATE public.cms_drafts SET content = d, revision = revision + 1, updated_at = now() WHERE document_key = 'site';
  END IF;
  UPDATE public.cms_documents SET published = p, updated_at = now() WHERE key = 'site';
  INSERT INTO public.cms_changes(document_key, scope, path, label, old_value, new_value, actor_id)
    VALUES ('site', page_slug, ARRAY['pages', idx::text], left(CASE WHEN do_restore THEN 'Restored page (as Draft): ' ELSE 'Deleted page: ' END || (pg->>'title'), 300), NULL, np, auth.uid());
  INSERT INTO public.cms_activity(actor_id, action, document_key, detail) VALUES (auth.uid(), CASE WHEN do_restore THEN 'restore_page' ELSE 'delete_page' END, 'site', left(pg->>'title', 300));
END $$;
REVOKE ALL ON FUNCTION public.cms_delete_page(text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_delete_page(text, boolean) TO authenticated;