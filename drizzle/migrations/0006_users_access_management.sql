ALTER TYPE public.cms_role ADD VALUE IF NOT EXISTS 'viewer';

CREATE TABLE public.cms_user_access (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','deactivated','removed')),
  permissions text[],
  invited_by uuid REFERENCES public.profiles(id),
  invited_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.cms_user_access TO authenticated;
GRANT ALL ON public.cms_user_access TO service_role;
ALTER TABLE public.cms_user_access ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.cms_all_permissions() RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT ARRAY['dashboard','content_mgmt','edit_faq','edit_product','edit_messages','edit_scripts','edit_home','edit_upsell','edit_pushsell','edit_consultancy','add_content','delete_content','publish','view_history','restore','users_access','manage_admins','settings']::text[]
$$;

CREATE OR REPLACE FUNCTION public.cms_role_defaults(r text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE r
    WHEN 'super_admin' THEN public.cms_all_permissions()
    WHEN 'content_admin' THEN ARRAY['dashboard','content_mgmt','edit_faq','edit_product','edit_messages','edit_scripts','edit_home','edit_upsell','edit_pushsell','edit_consultancy','add_content','delete_content','publish','view_history','restore']::text[]
    WHEN 'editor' THEN ARRAY['dashboard','content_mgmt','edit_faq','edit_product','edit_messages','edit_scripts','edit_home','edit_upsell','edit_pushsell','edit_consultancy','add_content','view_history']::text[]
    WHEN 'viewer' THEN ARRAY['dashboard','view_history']::text[]
    ELSE ARRAY[]::text[] END
$$;

CREATE OR REPLACE FUNCTION public.cms_current_role() RETURNS public.cms_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT r.role FROM public.user_roles r LEFT JOIN public.cms_user_access a ON a.user_id=r.user_id
  WHERE r.user_id=auth.uid() AND coalesce(a.status,'active')='active'
$$;

CREATE OR REPLACE FUNCTION public.cms_my_permissions() RETURNS text[] LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE r text; p text[];
BEGIN
  r := public.cms_current_role()::text;
  IF r IS NULL THEN RETURN ARRAY[]::text[]; END IF;
  IF r='super_admin' THEN RETURN public.cms_all_permissions(); END IF;
  SELECT permissions INTO p FROM public.cms_user_access WHERE user_id=auth.uid();
  RETURN coalesce(p, public.cms_role_defaults(r));
END $$;

CREATE OR REPLACE FUNCTION public.cms_has_perm(p text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT p = ANY(public.cms_my_permissions())
$$;

CREATE POLICY access_read ON public.cms_user_access FOR SELECT TO authenticated
  USING (user_id=auth.uid() OR public.cms_has_perm('users_access'));

-- Which permission a change at this location needs.
CREATE OR REPLACE FUNCTION public.cms_doc_area(k text, path text[]) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE pg jsonb;
BEGIN
  IF k='push-sell' THEN RETURN 'edit_pushsell'; END IF;
  IF k='consultancy' THEN RETURN 'edit_consultancy'; END IF;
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

CREATE OR REPLACE FUNCTION public.cms_can_edit(k text) RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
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
    WHEN 'assets' THEN true
    ELSE false END;
END $$;

CREATE OR REPLACE FUNCTION public.cms_patch(k text, path text[], expected jsonb, new_value jsonb, scope text, label text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE p jsonb; d jsonb; cid uuid; area text; r text;
BEGIN
  r := public.cms_current_role()::text;
  IF r IS NULL THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF path IS NULL OR array_length(path,1) IS NULL OR new_value IS NULL THEN RAISE EXCEPTION 'Invalid change'; END IF;
  area := public.cms_doc_area(k, path);
  IF r <> 'super_admin' THEN
    IF area='super' OR NOT public.cms_has_perm(area) OR NOT public.cms_has_perm('publish') THEN RAISE EXCEPTION 'Forbidden'; END IF;
    IF jsonb_typeof(expected)='array' AND jsonb_typeof(new_value)='array' THEN
      IF jsonb_array_length(new_value) > jsonb_array_length(expected) AND NOT public.cms_has_perm('add_content') THEN RAISE EXCEPTION 'Forbidden'; END IF;
      IF jsonb_array_length(new_value) < jsonb_array_length(expected) AND NOT public.cms_has_perm('delete_content') THEN RAISE EXCEPTION 'Forbidden'; END IF;
    END IF;
  END IF;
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

CREATE OR REPLACE FUNCTION public.cms_publish(k text, expected_revision integer) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p jsonb;
BEGIN
  IF NOT public.cms_can_edit(k) OR NOT public.cms_has_perm('publish') THEN RAISE EXCEPTION 'Forbidden'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(k));
  SELECT content INTO p FROM public.cms_drafts WHERE document_key=k AND revision=expected_revision FOR UPDATE;
  IF p IS NULL THEN RAISE EXCEPTION 'Save or reload draft before publishing'; END IF;
  INSERT INTO public.cms_versions(document_key,content,created_by) SELECT key,published,auth.uid() FROM public.cms_documents WHERE key=k;
  UPDATE public.cms_documents SET published=p,updated_at=now() WHERE key=k;
  DELETE FROM public.cms_drafts WHERE document_key=k;
  INSERT INTO public.cms_activity(actor_id,action,document_key) VALUES(auth.uid(),'publish',k);
END $$;

DROP POLICY IF EXISTS changes_read ON public.cms_changes;
CREATE POLICY changes_read ON public.cms_changes FOR SELECT TO authenticated USING (public.cms_has_perm('view_history'));

-- Grants or changes another account's role, permissions and status.
CREATE OR REPLACE FUNCTION public.cms_manage_user(target uuid, new_role text, perms text[], new_status text, full_name text, event text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE caller text; target_role text; is_super boolean;
BEGIN
  caller := public.cms_current_role()::text;
  is_super := caller='super_admin';
  IF caller IS NULL OR NOT (is_super OR public.cms_has_perm('manage_admins')) THEN RAISE EXCEPTION 'Forbidden'; END IF;
  IF target = auth.uid() THEN RAISE EXCEPTION 'You cannot change your own access'; END IF;
  IF new_status NOT IN ('invited','active','deactivated','removed') THEN RAISE EXCEPTION 'Invalid status'; END IF;
  IF new_role IS NOT NULL AND new_role NOT IN ('super_admin','content_admin','editor','viewer') THEN RAISE EXCEPTION 'Invalid role'; END IF;
  IF perms IS NOT NULL AND NOT (perms <@ public.cms_all_permissions()) THEN RAISE EXCEPTION 'Invalid permission'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('cms-roles'));
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id=target) THEN RAISE EXCEPTION 'Account not found'; END IF;
  SELECT role::text INTO target_role FROM public.user_roles WHERE user_id=target;
  IF NOT is_super THEN
    IF target_role='super_admin' OR new_role='super_admin' THEN RAISE EXCEPTION 'Only Super Admins can manage Super Admin accounts'; END IF;
    IF perms IS NOT NULL AND NOT (perms <@ public.cms_my_permissions()) THEN RAISE EXCEPTION 'You can only grant permissions you have yourself'; END IF;
  END IF;
  IF new_role IS NULL OR new_status='removed' THEN
    DELETE FROM public.user_roles WHERE user_id=target;
  ELSE
    INSERT INTO public.user_roles(user_id, role) VALUES (target, new_role::public.cms_role)
      ON CONFLICT (user_id) DO UPDATE SET role=excluded.role;
  END IF;
  INSERT INTO public.cms_user_access(user_id, status, permissions, invited_by, invited_at, updated_at)
    VALUES (target, new_status, CASE WHEN new_role='super_admin' THEN NULL ELSE perms END, auth.uid(), CASE WHEN new_status='invited' THEN now() END, now())
    ON CONFLICT (user_id) DO UPDATE SET status=excluded.status, permissions=excluded.permissions,
      invited_at=CASE WHEN excluded.status='invited' THEN now() ELSE cms_user_access.invited_at END,
      invited_by=CASE WHEN excluded.status='invited' THEN auth.uid() ELSE cms_user_access.invited_by END,
      updated_at=now();
  IF full_name IS NOT NULL AND length(trim(full_name)) > 0 THEN
    UPDATE public.profiles SET display_name=left(trim(full_name),120) WHERE id=target;
  END IF;
  DELETE FROM public.cms_assignments WHERE user_id=target;
  INSERT INTO public.cms_activity(actor_id, action, detail)
    VALUES (auth.uid(), 'access_' || coalesce(nullif(event,''),'update'), json_build_object('user', target, 'role', new_role, 'status', new_status)::text);
END $$;

-- Called by an invited person after opening the invitation link and setting a password.
CREATE OR REPLACE FUNCTION public.cms_accept_invite() RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  UPDATE public.cms_user_access SET status='active', updated_at=now() WHERE user_id=auth.uid() AND status='invited';
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO public.cms_activity(actor_id, action, detail) VALUES (auth.uid(), 'access_invite_accepted', json_build_object('user', auth.uid())::text);
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.cms_my_permissions(), public.cms_has_perm(text), public.cms_doc_area(text,text[]), public.cms_manage_user(uuid,text,text[],text,text,text), public.cms_accept_invite() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cms_my_permissions(), public.cms_has_perm(text), public.cms_doc_area(text,text[]), public.cms_manage_user(uuid,text,text[],text,text,text), public.cms_accept_invite() TO authenticated;
GRANT EXECUTE ON FUNCTION public.cms_all_permissions(), public.cms_role_defaults(text) TO authenticated;