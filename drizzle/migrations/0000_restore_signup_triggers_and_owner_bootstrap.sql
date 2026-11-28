-- Profile row for every new account (the trigger was not carried over by the remix).
DROP TRIGGER IF EXISTS cms_on_auth_user_created ON auth.users;
CREATE TRIGGER cms_on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.cms_create_profile();

-- The confirmed portal Owner becomes Super Admin and IP-list Owner once their email is confirmed.
CREATE OR REPLACE FUNCTION public.cms_bootstrap_owner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND lower(NEW.email) = 'tanvir.paikarighor@gmail.com' THEN
    INSERT INTO public.user_roles(user_id, role)
      SELECT NEW.id, 'super_admin'::public.cms_role
      WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = NEW.id);
    INSERT INTO public.ip_allowlist_settings(id, enabled, owner_user_id, updated_by)
      VALUES (true, false, NEW.id, NEW.id)
      ON CONFLICT (id) DO UPDATE SET owner_user_id = coalesce(public.ip_allowlist_settings.owner_user_id, EXCLUDED.owner_user_id);
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.cms_bootstrap_owner() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS cms_on_auth_user_owner ON auth.users;
CREATE TRIGGER cms_on_auth_user_owner AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.cms_bootstrap_owner();