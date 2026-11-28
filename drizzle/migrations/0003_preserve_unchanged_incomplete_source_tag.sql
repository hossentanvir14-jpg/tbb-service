CREATE OR REPLACE FUNCTION public.cms_check_tag_content(site jsonb)
RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE page jsonb; node jsonb; row jsonb; category text; name text; definition text; identity text; seen text[]:=ARRAY[]::text[]; baseline jsonb; unchanged boolean;
BEGIN
 SELECT published INTO baseline FROM public.cms_documents WHERE key='site';
 FOR page IN SELECT value FROM jsonb_array_elements(site->'pages') WHERE value->>'slug'='tag-disposition' LOOP
  FOR node IN SELECT value FROM jsonb_array_elements(page->'nodes') WHERE value->>'kind'='table' LOOP
   IF node->'header' IS DISTINCT FROM '["Category","Tag Name","Definition"]'::jsonb THEN RAISE EXCEPTION 'Required tag columns: Category, Tag Name, Definition'; END IF;
   FOR row IN SELECT value FROM jsonb_array_elements(node->'rows') LOOP
    IF jsonb_array_length(row)<>3 THEN RAISE EXCEPTION 'Each tag needs three fields'; END IF;
    SELECT string_agg(segment->>'t','' ORDER BY bi,si) INTO category FROM jsonb_array_elements(row->0) WITH ORDINALITY AS b(block,bi) CROSS JOIN LATERAL jsonb_array_elements(block->'content') WITH ORDINALITY AS s(segment,si);
    SELECT string_agg(segment->>'t','' ORDER BY bi,si) INTO name FROM jsonb_array_elements(row->1) WITH ORDINALITY AS b(block,bi) CROSS JOIN LATERAL jsonb_array_elements(block->'content') WITH ORDINALITY AS s(segment,si);
    SELECT string_agg(segment->>'t','' ORDER BY bi,si) INTO definition FROM jsonb_array_elements(row->2) WITH ORDINALITY AS b(block,bi) CROSS JOIN LATERAL jsonb_array_elements(block->'content') WITH ORDINALITY AS s(segment,si);
    IF length(btrim(coalesce(category,'')))=0 OR length(btrim(coalesce(name,'')))=0 THEN RAISE EXCEPTION 'Category and Tag Name are required'; END IF;
    IF length(btrim(coalesce(definition,'')))=0 THEN
     SELECT EXISTS(SELECT 1 FROM jsonb_array_elements(baseline->'pages') p CROSS JOIN LATERAL jsonb_array_elements(p->'nodes') n CROSS JOIN LATERAL jsonb_array_elements(n->'rows') r WHERE p->>'slug'='tag-disposition' AND r=row) INTO unchanged;
     IF NOT unchanged AND NOT (baseline IS NULL AND row='[[{"type":"p","content":[{"t":"Not Interested"}]}],[{"type":"p","content":[{"t":"Not Interested"}]}],[]]'::jsonb) THEN RAISE EXCEPTION 'Category, Tag Name and Definition are required'; END IF;
    END IF;
    IF length(category)>200 OR length(name)>200 OR length(definition)>10000 THEN RAISE EXCEPTION 'Tag field too long'; END IF;
    identity:=lower(btrim(category))||chr(31)||lower(btrim(name));
    IF identity=ANY(seen) THEN RAISE EXCEPTION 'Duplicate Category and Tag Name'; END IF;
    seen:=array_append(seen,identity);
   END LOOP;
  END LOOP;
 END LOOP;
END $$;