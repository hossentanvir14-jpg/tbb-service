CREATE OR REPLACE FUNCTION public.cms_actor_names()
RETURNS TABLE(id uuid, display_name text) LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT p.id, coalesce(nullif(trim(p.display_name),''), u.email::text, 'Admin') FROM public.profiles p
  LEFT JOIN auth.users u ON u.id = p.id
  WHERE public.cms_current_role() IN ('super_admin','content_admin')
    AND (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = p.id)
      OR EXISTS (SELECT 1 FROM public.cms_activity a WHERE a.actor_id = p.id))
$$;
REVOKE ALL ON FUNCTION public.cms_actor_names() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cms_actor_names() TO authenticated;