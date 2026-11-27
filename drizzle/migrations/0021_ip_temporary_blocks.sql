ALTER TABLE public.ip_allowlist ADD COLUMN IF NOT EXISTS blocked_until timestamptz;
COMMENT ON COLUMN public.ip_allowlist.blocked_until IS 'Temporary block end. enabled=false with blocked_until in the future = temporarily blocked; once passed the entry counts as allowed again.';

-- Active = turned on, or a temporary block that has already ended.
CREATE OR REPLACE FUNCTION public.ip_entry_active(_enabled boolean, _blocked_until timestamptz)
RETURNS boolean LANGUAGE sql STABLE SET search_path TO 'public'
AS $$ SELECT _enabled OR (_blocked_until IS NOT NULL AND _blocked_until <= now()) $$;

CREATE OR REPLACE FUNCTION public.ip_gate_check(_ip text)
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s_enabled boolean := false; s_owner uuid; addr inet; e record; fails int := 0;
BEGIN
  SELECT enabled, owner_user_id INTO s_enabled, s_owner FROM public.ip_allowlist_settings WHERE id;
  BEGIN addr := nullif(_ip, '')::inet; EXCEPTION WHEN others THEN addr := NULL; END;
  IF addr IS NOT NULL THEN
    SELECT id, label INTO e FROM public.ip_allowlist WHERE public.ip_entry_active(enabled, blocked_until) AND addr <<= network ORDER BY masklen(network) DESC LIMIT 1;
  END IF;
  SELECT count(*) INTO fails FROM public.ip_access_logs
    WHERE kind = 'owner_pass' AND outcome = 'failed' AND ip = coalesce(_ip, 'not detected') AND created_at > now() - interval '15 minutes';
  RETURN jsonb_build_object(
    'allowed', NOT coalesce(s_enabled, false) OR e.id IS NOT NULL,
    'reason', CASE WHEN NOT coalesce(s_enabled, false) THEN 'off' WHEN e.id IS NOT NULL THEN 'listed' WHEN addr IS NULL THEN 'undetected' ELSE 'not_listed' END,
    'owner_id', s_owner,
    'owner_failures', fails);
END $function$;

CREATE OR REPLACE FUNCTION public.ip_gate_log_denied(_ip text, _reason text, _path text)
 RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $function$
  INSERT INTO public.ip_access_logs(kind, outcome, ip, detail)
  VALUES ('site', 'blocked', coalesce(left(_ip, 64), 'not detected'),
    'Website visit refused: ' || CASE WHEN _reason = 'undetected' THEN 'IP address could not be verified' WHEN _reason = 'error' THEN 'network check failed' ELSE 'IP not allowed' END
    || coalesce(' · ' || left(nullif(_path, ''), 120), ''));
$function$;
REVOKE EXECUTE ON FUNCTION public.ip_gate_log_denied(text, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ip_gate_log_denied(text, text, text) TO service_role;

CREATE OR REPLACE FUNCTION public.ip_login_precheck(_email text, _ip text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s_enabled boolean := false; s_owner uuid; owner_email text; addr inet; e record;
BEGIN
  SELECT enabled, owner_user_id INTO s_enabled, s_owner FROM public.ip_allowlist_settings WHERE id;
  BEGIN addr := nullif(_ip, '')::inet; EXCEPTION WHEN others THEN addr := NULL; END;
  IF addr IS NOT NULL THEN
    SELECT id, label INTO e FROM public.ip_allowlist WHERE public.ip_entry_active(enabled, blocked_until) AND addr <<= network ORDER BY masklen(network) DESC LIMIT 1;
  END IF;
  IF NOT coalesce(s_enabled, false) THEN
    RETURN jsonb_build_object('allowed', true, 'reason', 'off', 'restriction', false, 'entry_id', e.id, 'label', e.label);
  END IF;
  SELECT lower(email) INTO owner_email FROM auth.users WHERE id = s_owner;
  IF owner_email IS NOT NULL AND owner_email = lower(btrim(coalesce(_email, ''))) THEN
    RETURN jsonb_build_object('allowed', true, 'reason', 'owner', 'restriction', true, 'entry_id', e.id, 'label', e.label);
  END IF;
  IF e.id IS NOT NULL THEN
    RETURN jsonb_build_object('allowed', true, 'reason', 'listed', 'restriction', true, 'entry_id', e.id, 'label', e.label);
  END IF;
  INSERT INTO public.ip_access_logs(kind, outcome, ip, user_id, email, detail)
  VALUES ('access', 'blocked', coalesce(_ip, 'not detected'), NULL, left(lower(btrim(coalesce(_email, ''))), 254),
    'Sign-in refused before login: ' || CASE WHEN addr IS NULL THEN 'IP address could not be verified' ELSE 'IP not on the allowlist' END);
  RETURN jsonb_build_object('allowed', false, 'reason', CASE WHEN addr IS NULL THEN 'undetected' ELSE 'not_listed' END, 'restriction', true);
END $function$;

CREATE OR REPLACE FUNCTION public.ip_session_allowed()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT coalesce((SELECT NOT s.enabled OR s.owner_user_id = auth.uid() FROM public.ip_allowlist_settings s WHERE s.id), true)
    OR EXISTS (
      SELECT 1 FROM public.ip_session_grants g
      JOIN public.ip_allowlist e ON public.ip_entry_active(e.enabled, e.blocked_until) AND g.ip <<= e.network
      WHERE g.session_id = nullif(auth.jwt()->>'session_id','')::uuid
        AND g.user_id = auth.uid() AND g.expires_at > now())
$function$;

CREATE OR REPLACE FUNCTION public.ip_verify_session(_user uuid, _session uuid, _ip text, _email text, _event text)
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s_enabled boolean := false; s_owner uuid; addr inet; e_id uuid; e_label text; prev_ip inet; had_prev boolean := false; owner boolean;
BEGIN
  SELECT enabled, owner_user_id INTO s_enabled, s_owner FROM public.ip_allowlist_settings WHERE id;
  owner := s_owner IS NOT NULL AND s_owner = _user;
  BEGIN addr := nullif(_ip,'')::inet; EXCEPTION WHEN others THEN addr := NULL; END;
  DELETE FROM public.ip_session_grants WHERE user_id=_user AND expires_at < now();
  IF addr IS NOT NULL THEN
    SELECT id, label INTO e_id, e_label FROM public.ip_allowlist WHERE public.ip_entry_active(enabled, blocked_until) AND addr <<= network ORDER BY masklen(network) DESC LIMIT 1;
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
END $function$;

CREATE OR REPLACE FUNCTION public.ip_allowlist_set_restriction(_enabled boolean, _caller_ip text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE s record; addr inet;
BEGIN
  PERFORM public.ip_require_manager();
  SELECT * INTO s FROM public.ip_allowlist_settings WHERE id;
  IF _enabled AND s.owner_user_id IS DISTINCT FROM auth.uid() THEN
    BEGIN addr := nullif(_caller_ip,'')::inet; EXCEPTION WHEN others THEN addr := NULL; END;
    IF addr IS NULL OR NOT EXISTS (SELECT 1 FROM public.ip_allowlist WHERE public.ip_entry_active(enabled, blocked_until) AND addr <<= network) THEN
      RAISE EXCEPTION 'Add and enable your current IP first, or you would lock yourself out';
    END IF;
  END IF;
  UPDATE public.ip_allowlist_settings SET enabled=_enabled, updated_at=now(), updated_by=auth.uid() WHERE id;
  PERFORM public.ip_log_admin(CASE WHEN _enabled THEN 'restriction_on' ELSE 'restriction_off' END,_caller_ip,
    CASE WHEN _enabled THEN 'Turned IP restriction ON' ELSE 'Turned IP restriction OFF' END);
END $function$;

-- Allow (true) or block permanently (false); either way any temporary block is cleared.
CREATE OR REPLACE FUNCTION public.ip_allowlist_toggle(_id uuid, _enabled boolean, _caller_ip text)
 RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE old record;
BEGIN
  PERFORM public.ip_require_manager();
  UPDATE public.ip_allowlist SET enabled=_enabled, blocked_until=NULL, updated_at=now(), updated_by=auth.uid() WHERE id=_id RETURNING * INTO old;
  IF old.id IS NULL THEN RAISE EXCEPTION 'IP entry not found'; END IF;
  PERFORM public.ip_log_admin(CASE WHEN _enabled THEN 'enable' ELSE 'disable' END,_caller_ip,
    CASE WHEN _enabled THEN 'Enabled ' ELSE 'Blocked permanently ' END||old.network::text||' · '||old.label);
END $function$;

CREATE OR REPLACE FUNCTION public.ip_allowlist_block_temporarily(_id uuid, _minutes integer, _caller_ip text)
 RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE old record;
BEGIN
  PERFORM public.ip_require_manager();
  IF _minutes IS NULL OR _minutes < 1 OR _minutes > 43200 THEN RAISE EXCEPTION 'Choose between 1 minute and 30 days'; END IF;
  UPDATE public.ip_allowlist SET enabled=false, blocked_until=now() + make_interval(mins => _minutes), updated_at=now(), updated_by=auth.uid()
    WHERE id=_id RETURNING * INTO old;
  IF old.id IS NULL THEN RAISE EXCEPTION 'IP entry not found'; END IF;
  PERFORM public.ip_log_admin('temp_block',_caller_ip,'Blocked '||old.network::text||' · '||old.label||' for '||_minutes||' min (until '||to_char(old.blocked_until AT TIME ZONE 'Asia/Dhaka','DD Mon HH24:MI')||' Dhaka)');
  RETURN old.blocked_until;
END $function$;
REVOKE EXECUTE ON FUNCTION public.ip_allowlist_block_temporarily(uuid, integer, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ip_allowlist_block_temporarily(uuid, integer, text) TO authenticated, service_role;