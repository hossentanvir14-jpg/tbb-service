CREATE TABLE public.ip_allowlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  network cidr NOT NULL UNIQUE,
  label text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid,
  updated_by uuid
);
GRANT SELECT ON public.ip_allowlist TO authenticated;
GRANT ALL ON public.ip_allowlist TO service_role;
ALTER TABLE public.ip_allowlist ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ip_allowlist_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  enabled boolean NOT NULL DEFAULT false,
  owner_user_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);
GRANT SELECT ON public.ip_allowlist_settings TO authenticated;
GRANT ALL ON public.ip_allowlist_settings TO service_role;
ALTER TABLE public.ip_allowlist_settings ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ip_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  outcome text NOT NULL,
  ip text,
  user_id uuid,
  email text,
  detail text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ip_access_logs_created_idx ON public.ip_access_logs (created_at DESC);
GRANT SELECT ON public.ip_access_logs TO authenticated;
GRANT ALL ON public.ip_access_logs TO service_role;
ALTER TABLE public.ip_access_logs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.ip_session_grants (
  session_id uuid PRIMARY KEY,
  user_id uuid NOT NULL,
  ip inet NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX ip_session_grants_user_idx ON public.ip_session_grants (user_id);
GRANT ALL ON public.ip_session_grants TO service_role;
ALTER TABLE public.ip_session_grants ENABLE ROW LEVEL SECURITY;

INSERT INTO public.ip_allowlist_settings (id, enabled, owner_user_id)
SELECT true, false, (SELECT id FROM auth.users WHERE lower(email)='tanvir.paikarighor@gmail.com' LIMIT 1);

-- Does the current request's session pass the IP allowlist?
CREATE OR REPLACE FUNCTION public.ip_session_allowed() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce((SELECT NOT s.enabled OR s.owner_user_id = auth.uid() FROM public.ip_allowlist_settings s WHERE s.id), true)
    OR EXISTS (
      SELECT 1 FROM public.ip_session_grants g
      JOIN public.ip_allowlist e ON e.enabled AND g.ip <<= e.network
      WHERE g.session_id = nullif(auth.jwt()->>'session_id','')::uuid
        AND g.user_id = auth.uid() AND g.expires_at > now())
$$;
REVOKE EXECUTE ON FUNCTION public.ip_session_allowed() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ip_session_allowed() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.cms_current_role() RETURNS cms_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT r.role FROM public.user_roles r LEFT JOIN public.cms_user_access a ON a.user_id=r.user_id
  WHERE r.user_id=auth.uid() AND coalesce(a.status,'active')='active' AND public.ip_session_allowed()
$$;

CREATE POLICY ip_allowlist_read ON public.ip_allowlist FOR SELECT TO authenticated USING ((select public.cms_current_role()) = 'super_admin');
CREATE POLICY ip_settings_read ON public.ip_allowlist_settings FOR SELECT TO authenticated USING ((select public.cms_current_role()) = 'super_admin');
CREATE POLICY ip_logs_read ON public.ip_access_logs FOR SELECT TO authenticated USING ((select public.cms_current_role()) = 'super_admin');

-- Server-only: record a verification of a session from an IP (called by the app server with the service key).
CREATE OR REPLACE FUNCTION public.ip_verify_session(_user uuid, _session uuid, _ip text, _email text, _event text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s record; addr inet; e record; prev record; owner boolean;
BEGIN
  SELECT * INTO s FROM public.ip_allowlist_settings WHERE id;
  owner := s.owner_user_id IS NOT NULL AND s.owner_user_id = _user;
  BEGIN addr := nullif(_ip,'')::inet; EXCEPTION WHEN others THEN addr := NULL; END;
  DELETE FROM public.ip_session_grants WHERE user_id=_user AND expires_at < now();
  IF addr IS NOT NULL THEN
    SELECT * INTO e FROM public.ip_allowlist WHERE enabled AND addr <<= network ORDER BY masklen(network) DESC LIMIT 1;
  END IF;
  IF owner OR NOT coalesce(s.enabled,false) THEN
    IF _event='sign_in' THEN
      INSERT INTO public.ip_access_logs(kind,outcome,ip,user_id,email,detail)
      VALUES ('access','allowed',_ip,_user,_email, CASE WHEN owner THEN 'Owner (exempt)' ELSE 'Restriction off' END || coalesce(' · '||e.label,''));
    END IF;
    IF e.id IS NOT NULL AND _session IS NOT NULL THEN
      INSERT INTO public.ip_session_grants(session_id,user_id,ip,expires_at) VALUES (_session,_user,addr,now()+interval '15 minutes')
      ON CONFLICT (session_id) DO UPDATE SET ip=excluded.ip, user_id=excluded.user_id, verified_at=now(), expires_at=excluded.expires_at;
    END IF;
    RETURN jsonb_build_object('allowed',true,'reason',CASE WHEN owner THEN 'owner' ELSE 'off' END,'label',e.label);
  END IF;
  IF e.id IS NULL OR _session IS NULL THEN
    DELETE FROM public.ip_session_grants WHERE session_id=_session;
    INSERT INTO public.ip_access_logs(kind,outcome,ip,user_id,email,detail)
    VALUES ('access','blocked',coalesce(_ip,'not detected'),_user,_email, CASE WHEN addr IS NULL THEN 'IP address could not be verified' ELSE 'IP not on the allowlist' END);
    RETURN jsonb_build_object('allowed',false,'reason',CASE WHEN addr IS NULL THEN 'undetected' ELSE 'not_listed' END);
  END IF;
  SELECT * INTO prev FROM public.ip_session_grants WHERE session_id=_session AND expires_at > now();
  INSERT INTO public.ip_session_grants(session_id,user_id,ip,expires_at) VALUES (_session,_user,addr,now()+interval '15 minutes')
  ON CONFLICT (session_id) DO UPDATE SET ip=excluded.ip, user_id=excluded.user_id, verified_at=now(), expires_at=excluded.expires_at;
  IF _event='sign_in' OR prev.session_id IS NULL OR prev.ip <> addr THEN
    INSERT INTO public.ip_access_logs(kind,outcome,ip,user_id,email,detail) VALUES ('access','allowed',_ip,_user,_email,e.label);
  END IF;
  RETURN jsonb_build_object('allowed',true,'reason','listed','label',e.label);
END $$;
REVOKE EXECUTE ON FUNCTION public.ip_verify_session(uuid,uuid,text,text,text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ip_verify_session(uuid,uuid,text,text,text) TO service_role;

CREATE OR REPLACE FUNCTION public.ip_log_admin(_outcome text, _ip text, _detail text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.ip_access_logs(kind,outcome,ip,user_id,email,detail)
  VALUES ('admin',_outcome,_ip,auth.uid(),(SELECT email FROM auth.users WHERE id=auth.uid()),_detail)
$$;
REVOKE EXECUTE ON FUNCTION public.ip_log_admin(text,text,text) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.ip_require_manager() RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.cms_current_role() IS DISTINCT FROM 'super_admin' THEN RAISE EXCEPTION 'Forbidden'; END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.ip_require_manager() FROM public, anon;

CREATE OR REPLACE FUNCTION public.ip_allowlist_save(_id uuid, _network text, _label text, _caller_ip text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE net cidr; lbl text := btrim(coalesce(_label,'')); rid uuid; old record;
BEGIN
  PERFORM public.ip_require_manager();
  BEGIN net := btrim(_network)::cidr; EXCEPTION WHEN others THEN RAISE EXCEPTION 'Invalid IP address or network range'; END;
  IF lbl = '' OR length(lbl) > 80 THEN RAISE EXCEPTION 'Label is required (up to 80 characters)'; END IF;
  IF EXISTS (SELECT 1 FROM public.ip_allowlist WHERE network = net AND id IS DISTINCT FROM _id) THEN
    RAISE EXCEPTION 'This IP address is already on the allowlist';
  END IF;
  IF _id IS NULL THEN
    INSERT INTO public.ip_allowlist(network,label,created_by,updated_by) VALUES (net,lbl,auth.uid(),auth.uid()) RETURNING id INTO rid;
    PERFORM public.ip_log_admin('add',_caller_ip,'Added '||net::text||' · '||lbl);
  ELSE
    SELECT * INTO old FROM public.ip_allowlist WHERE id=_id;
    IF old.id IS NULL THEN RAISE EXCEPTION 'IP entry not found'; END IF;
    UPDATE public.ip_allowlist SET network=net,label=lbl,updated_at=now(),updated_by=auth.uid() WHERE id=_id RETURNING id INTO rid;
    PERFORM public.ip_log_admin('edit',_caller_ip,'Edited '||old.network::text||' · '||old.label||' → '||net::text||' · '||lbl);
  END IF;
  RETURN rid;
END $$;

CREATE OR REPLACE FUNCTION public.ip_allowlist_toggle(_id uuid, _enabled boolean, _caller_ip text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE old record;
BEGIN
  PERFORM public.ip_require_manager();
  UPDATE public.ip_allowlist SET enabled=_enabled, updated_at=now(), updated_by=auth.uid() WHERE id=_id RETURNING * INTO old;
  IF old.id IS NULL THEN RAISE EXCEPTION 'IP entry not found'; END IF;
  PERFORM public.ip_log_admin(CASE WHEN _enabled THEN 'enable' ELSE 'disable' END,_caller_ip,
    CASE WHEN _enabled THEN 'Enabled ' ELSE 'Disabled ' END||old.network::text||' · '||old.label);
END $$;

CREATE OR REPLACE FUNCTION public.ip_allowlist_remove(_id uuid, _caller_ip text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE old record;
BEGIN
  PERFORM public.ip_require_manager();
  DELETE FROM public.ip_allowlist WHERE id=_id RETURNING * INTO old;
  IF old.id IS NULL THEN RAISE EXCEPTION 'IP entry not found'; END IF;
  PERFORM public.ip_log_admin('delete',_caller_ip,'Deleted '||old.network::text||' · '||old.label);
END $$;

-- Turning the restriction on is refused when it would lock out the (non-Owner) admin doing it.
CREATE OR REPLACE FUNCTION public.ip_allowlist_set_restriction(_enabled boolean, _caller_ip text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s record; addr inet;
BEGIN
  PERFORM public.ip_require_manager();
  SELECT * INTO s FROM public.ip_allowlist_settings WHERE id;
  IF _enabled AND s.owner_user_id IS DISTINCT FROM auth.uid() THEN
    BEGIN addr := nullif(_caller_ip,'')::inet; EXCEPTION WHEN others THEN addr := NULL; END;
    IF addr IS NULL OR NOT EXISTS (SELECT 1 FROM public.ip_allowlist WHERE enabled AND addr <<= network) THEN
      RAISE EXCEPTION 'Add and enable your current IP first, or you would lock yourself out';
    END IF;
  END IF;
  UPDATE public.ip_allowlist_settings SET enabled=_enabled, updated_at=now(), updated_by=auth.uid() WHERE id;
  PERFORM public.ip_log_admin(CASE WHEN _enabled THEN 'restriction_on' ELSE 'restriction_off' END,_caller_ip,
    CASE WHEN _enabled THEN 'Turned IP restriction ON' ELSE 'Turned IP restriction OFF' END);
END $$;

REVOKE EXECUTE ON FUNCTION public.ip_allowlist_save(uuid,text,text,text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.ip_allowlist_toggle(uuid,boolean,text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.ip_allowlist_remove(uuid,text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.ip_allowlist_set_restriction(boolean,text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ip_allowlist_save(uuid,text,text,text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ip_allowlist_toggle(uuid,boolean,text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ip_allowlist_remove(uuid,text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ip_allowlist_set_restriction(boolean,text) TO authenticated, service_role;