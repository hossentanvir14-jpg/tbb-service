CREATE OR REPLACE FUNCTION public.cms_all_permissions() RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT ARRAY['dashboard','content_mgmt','edit_faq','edit_product','edit_messages','edit_scripts','edit_home','edit_upsell','edit_pushsell','edit_consultancy','edit_delivery','add_content','delete_content','publish','view_history','restore','users_access','manage_admins','settings']::text[]
$$;

CREATE OR REPLACE FUNCTION public.cms_role_defaults(r text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE r
    WHEN 'super_admin' THEN public.cms_all_permissions()
    WHEN 'content_admin' THEN ARRAY['dashboard','content_mgmt','edit_faq','edit_product','edit_messages','edit_scripts','edit_home','edit_upsell','edit_pushsell','edit_consultancy','edit_delivery','add_content','delete_content','publish','view_history','restore']::text[]
    WHEN 'editor' THEN ARRAY['dashboard','content_mgmt','edit_faq','edit_product','edit_messages','edit_scripts','edit_home','edit_upsell','edit_pushsell','edit_consultancy','add_content','view_history']::text[]
    WHEN 'viewer' THEN ARRAY['dashboard','view_history']::text[]
    ELSE ARRAY[]::text[] END
$$;

CREATE OR REPLACE FUNCTION public.cms_can_edit(k text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE r text; p text[];
BEGIN
  r := public.cms_current_role()::text;
  IF r IS NULL THEN RETURN false; END IF;
  IF r='super_admin' THEN RETURN true; END IF;
  p := public.cms_my_permissions();
  IF k='settings' THEN RETURN 'settings'=ANY(p); END IF;
  IF NOT ('content_mgmt'=ANY(p)) THEN RETURN false; END IF;
  RETURN CASE k
    WHEN 'site' THEN p && ARRAY['edit_faq','edit_product','edit_messages','edit_scripts','edit_home','edit_upsell']
    WHEN 'push-sell' THEN 'edit_pushsell'=ANY(p)
    WHEN 'consultancy' THEN 'edit_consultancy'=ANY(p)
    WHEN 'delivery' THEN 'edit_delivery'=ANY(p)
    WHEN 'assets' THEN true
    ELSE false END;
END $$;

CREATE OR REPLACE FUNCTION public.cms_doc_area(k text, path text[]) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE pg jsonb;
BEGIN
  IF k='push-sell' THEN RETURN 'edit_pushsell'; END IF;
  IF k='consultancy' THEN RETURN 'edit_consultancy'; END IF;
  IF k='delivery' THEN RETURN 'edit_delivery'; END IF;
  IF k='assets' THEN RETURN 'content_mgmt'; END IF;
  IF k='settings' THEN RETURN 'settings'; END IF;
  IF path[1]='pages' THEN
    IF array_length(path,1) < 2 OR path[2] !~ '^\d+$' THEN RETURN 'super'; END IF;
    SELECT published->'pages'->(path[2]::int) INTO pg FROM public.cms_documents WHERE key='site';
    IF pg IS NULL THEN RETURN 'super'; END IF;
    IF pg->>'slug'='special-offer-campaign' THEN RETURN 'edit_upsell'; END IF;
    RETURN CASE pg->>'kind' WHEN 'product' THEN 'edit_product' WHEN 'faq' THEN 'edit_faq' WHEN 'sop' THEN 'edit_scripts' WHEN 'guideline' THEN 'edit_scripts' ELSE 'edit_messages' END;
  END IF;
  RETURN 'edit_home';
END $$;

-- Admins who can already publish home content also manage delivery settings.
UPDATE public.cms_user_access SET permissions = array_append(permissions, 'edit_delivery')
WHERE 'publish' = ANY(permissions) AND 'edit_home' = ANY(permissions) AND NOT ('edit_delivery' = ANY(permissions));