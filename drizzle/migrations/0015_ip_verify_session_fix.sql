CREATE OR REPLACE FUNCTION public.ip_verify_session(_user uuid, _session uuid, _ip text, _email text, _event text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s_enabled boolean := false; s_owner uuid; addr inet; e_id uuid; e_label text; prev_ip inet; had_prev boolean := false; owner boolean;
BEGIN
  SELECT enabled, owner_user_id INTO s_enabled, s_owner FROM public.ip_allowlist_settings WHERE id;
  owner := s_owner IS NOT NULL AND s_owner = _user;
  BEGIN addr := nullif(_ip,'')::inet; EXCEPTION WHEN others THEN addr := NULL; END;
  DELETE FROM public.ip_session_grants WHERE user_id=_user AND expires_at < now();
  IF addr IS NOT NULL THEN
    SELECT id, label INTO e_id, e_label FROM public.ip_allowlist WHERE enabled AND addr <<= network ORDER BY masklen(network) DESC LIMIT 1;
  END IF;
  IF owner OR NOT coalesce(s_enabled,false) THEN
    IF _event='sign_in' THEN
      INSERT INTO public.ip_access_logs(kind,outcome,ip,user_id,email,detail)
      VALUES ('access','allowed',coalesce(_ip,'not detected'),_user,_email, CASE WHEN owner THEN 'Owner (exempt)' ELSE 'Restriction off' END || coalesce(' · '||e_label,''));
    END IF;
    IF e_id IS NOT NULL AND _session IS NOT NULL THEN
      INSERT INTO public.ip_session_grants(session_id,user_id,ip,expires_at) VALUES (_session,_user,addr,now()+interval '15 minutes')
      ON CONFLICT (session_id) DO UPDATE SET ip=excluded.ip, user_id=excluded.user_id, verified_at=now(), expires_at=excluded.expires_at;
    END IF;
    RETURN jsonb_build_object('allowed',true,'reason',CASE WHEN owner THEN 'owner' ELSE 'off' END,'label',e_label);
  END IF;
  IF e_id IS NULL OR _session IS NULL THEN
    DELETE FROM public.ip_session_grants WHERE session_id=_session;
    INSERT INTO public.ip_access_logs(kind,outcome,ip,user_id,email,detail)
    VALUES ('access','blocked',coalesce(_ip,'not detected'),_user,_email, CASE WHEN addr IS NULL THEN 'IP address could not be verified' ELSE 'IP not on the allowlist' END);
    RETURN jsonb_build_object('allowed',false,'reason',CASE WHEN addr IS NULL THEN 'undetected' ELSE 'not_listed' END);
  END IF;
  SELECT ip, true INTO prev_ip, had_prev FROM public.ip_session_grants WHERE session_id=_session AND expires_at > now();
  INSERT INTO public.ip_session_grants(session_id,user_id,ip,expires_at) VALUES (_session,_user,addr,now()+interval '15 minutes')
  ON CONFLICT (session_id) DO UPDATE SET ip=excluded.ip, user_id=excluded.user_id, verified_at=now(), expires_at=excluded.expires_at;
  IF _event='sign_in' OR NOT coalesce(had_prev,false) OR prev_ip <> addr THEN
    INSERT INTO public.ip_access_logs(kind,outcome,ip,user_id,email,detail) VALUES ('access','allowed',_ip,_user,_email,e_label);
  END IF;
  RETURN jsonb_build_object('allowed',true,'reason','listed','label',e_label);
END $$;
REVOKE EXECUTE ON FUNCTION public.ip_verify_session(uuid,uuid,text,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ip_verify_session(uuid,uuid,text,text,text) TO service_role;