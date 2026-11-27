CREATE OR REPLACE FUNCTION public.ip_gate_check(_ip text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE s_enabled boolean := false; s_owner uuid; addr inet; e record; fails int := 0;
BEGIN
  SELECT enabled, owner_user_id INTO s_enabled, s_owner FROM public.ip_allowlist_settings WHERE id;
  BEGIN addr := nullif(_ip, '')::inet; EXCEPTION WHEN others THEN addr := NULL; END;
  IF addr IS NOT NULL THEN
    SELECT id, label INTO e FROM public.ip_allowlist WHERE enabled AND addr <<= network ORDER BY masklen(network) DESC LIMIT 1;
  END IF;
  SELECT count(*) INTO fails FROM public.ip_access_logs
    WHERE kind = 'owner_pass' AND outcome = 'failed' AND ip = coalesce(_ip, 'not detected') AND created_at > now() - interval '15 minutes';
  RETURN jsonb_build_object(
    'allowed', NOT coalesce(s_enabled, false) OR e.id IS NOT NULL,
    'reason', CASE WHEN NOT coalesce(s_enabled, false) THEN 'off' WHEN e.id IS NOT NULL THEN 'listed' WHEN addr IS NULL THEN 'undetected' ELSE 'not_listed' END,
    'owner_id', s_owner,
    'owner_failures', fails);
END $$;
REVOKE EXECUTE ON FUNCTION public.ip_gate_check(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ip_gate_check(text) TO service_role;

CREATE OR REPLACE FUNCTION public.ip_gate_log(_ip text, _outcome text, _user uuid, _email text, _detail text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.ip_access_logs(kind, outcome, ip, user_id, email, detail)
  VALUES ('owner_pass', left(_outcome, 20), coalesce(left(_ip, 64), 'not detected'), _user, left(lower(btrim(coalesce(_email, ''))), 254), left(coalesce(_detail, ''), 300));
$$;
REVOKE EXECUTE ON FUNCTION public.ip_gate_log(text, text, uuid, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ip_gate_log(text, text, uuid, text, text) TO service_role;