CREATE OR REPLACE FUNCTION public.ip_login_precheck(_email text, _ip text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s_enabled boolean := false; s_owner uuid; owner_email text; addr inet; listed boolean := false;
BEGIN
  SELECT enabled, owner_user_id INTO s_enabled, s_owner FROM public.ip_allowlist_settings WHERE id;
  IF NOT coalesce(s_enabled, false) THEN RETURN jsonb_build_object('allowed', true, 'reason', 'off'); END IF;
  SELECT lower(email) INTO owner_email FROM auth.users WHERE id = s_owner;
  IF owner_email IS NOT NULL AND owner_email = lower(btrim(coalesce(_email, ''))) THEN
    RETURN jsonb_build_object('allowed', true, 'reason', 'owner');
  END IF;
  BEGIN addr := nullif(_ip, '')::inet; EXCEPTION WHEN others THEN addr := NULL; END;
  IF addr IS NOT NULL THEN
    SELECT EXISTS (SELECT 1 FROM public.ip_allowlist WHERE enabled AND addr <<= network) INTO listed;
  END IF;
  IF listed THEN RETURN jsonb_build_object('allowed', true, 'reason', 'listed'); END IF;
  INSERT INTO public.ip_access_logs(kind, outcome, ip, user_id, email, detail)
  VALUES ('access', 'blocked', coalesce(_ip, 'not detected'), NULL, left(lower(btrim(coalesce(_email, ''))), 254),
    'Sign-in refused before login: ' || CASE WHEN addr IS NULL THEN 'IP address could not be verified' ELSE 'IP not on the allowlist' END);
  RETURN jsonb_build_object('allowed', false, 'reason', CASE WHEN addr IS NULL THEN 'undetected' ELSE 'not_listed' END);
END $$;
REVOKE EXECUTE ON FUNCTION public.ip_login_precheck(text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ip_login_precheck(text, text) TO service_role;