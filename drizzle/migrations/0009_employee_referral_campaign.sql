CREATE TYPE public.referral_status AS ENUM ('pending','interview_scheduled','selected','training','certified','rejected');
CREATE TYPE public.referral_payment AS ENUM ('unpaid','paid');

CREATE OR REPLACE FUNCTION public.cms_all_permissions() RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT ARRAY['dashboard','content_mgmt','edit_faq','edit_product','edit_messages','edit_scripts','edit_home','edit_upsell','edit_pushsell','edit_consultancy','edit_delivery','edit_referral','manage_referrals','add_content','delete_content','publish','view_history','restore','users_access','manage_admins','settings']::text[]
$$;

CREATE OR REPLACE FUNCTION public.cms_role_defaults(r text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE r
    WHEN 'super_admin' THEN public.cms_all_permissions()
    WHEN 'content_admin' THEN ARRAY['dashboard','content_mgmt','edit_faq','edit_product','edit_messages','edit_scripts','edit_home','edit_upsell','edit_pushsell','edit_consultancy','edit_delivery','edit_referral','manage_referrals','add_content','delete_content','publish','view_history','restore']::text[]
    WHEN 'editor' THEN ARRAY['dashboard','content_mgmt','edit_faq','edit_product','edit_messages','edit_scripts','edit_home','edit_upsell','edit_pushsell','edit_consultancy','edit_referral','add_content','view_history']::text[]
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
    WHEN 'referral' THEN 'edit_referral'=ANY(p)
    WHEN 'assets' THEN true
    ELSE false END;
END $$;

CREATE OR REPLACE FUNCTION public.cms_doc_area(k text, path text[]) RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE pg jsonb;
BEGIN
  IF k='push-sell' THEN RETURN 'edit_pushsell'; END IF;
  IF k='consultancy' THEN RETURN 'edit_consultancy'; END IF;
  IF k='delivery' THEN RETURN 'edit_delivery'; END IF;
  IF k='referral' THEN RETURN 'edit_referral'; END IF;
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

CREATE OR REPLACE FUNCTION public.cms_can_manage_referrals() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
  SELECT coalesce(public.cms_current_role()='super_admin' OR public.cms_has_perm('manage_referrals'), false)
$$;
REVOKE ALL ON FUNCTION public.cms_can_manage_referrals() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cms_can_manage_referrals() TO authenticated;

CREATE TABLE public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id text NOT NULL CHECK (length(btrim(employee_id)) BETWEEN 1 AND 40),
  employee_name text NOT NULL CHECK (length(btrim(employee_name)) BETWEEN 1 AND 120),
  employee_lob text NOT NULL CHECK (length(btrim(employee_lob)) BETWEEN 1 AND 80),
  candidate_name text NOT NULL CHECK (length(btrim(candidate_name)) BETWEEN 1 AND 120),
  candidate_phone text NOT NULL CHECK (candidate_phone ~ '^01[3-9][0-9]{8}$'),
  interview_date date,
  status public.referral_status NOT NULL DEFAULT 'pending',
  certification_date date,
  reward_amount integer CHECK (reward_amount IS NULL OR reward_amount BETWEEN 0 AND 1000000),
  payment_status public.referral_payment NOT NULL DEFAULT 'unpaid',
  paid_at timestamptz,
  notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 1000),
  verified_by uuid,
  verified_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT referrals_certified_has_date CHECK ((status = 'certified') = (certification_date IS NOT NULL)),
  CONSTRAINT referrals_paid_only_certified CHECK (payment_status = 'unpaid' OR status = 'certified')
);
CREATE UNIQUE INDEX referrals_candidate_phone_key ON public.referrals (candidate_phone);
CREATE INDEX referrals_certification_date_idx ON public.referrals (certification_date);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.referrals TO authenticated;
GRANT ALL ON public.referrals TO service_role;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;
CREATE POLICY referrals_select ON public.referrals FOR SELECT TO authenticated USING (public.cms_can_manage_referrals());
CREATE POLICY referrals_insert ON public.referrals FOR INSERT TO authenticated WITH CHECK (public.cms_can_manage_referrals());
CREATE POLICY referrals_update ON public.referrals FOR UPDATE TO authenticated USING (public.cms_can_manage_referrals()) WITH CHECK (public.cms_can_manage_referrals());
CREATE POLICY referrals_delete ON public.referrals FOR DELETE TO authenticated USING (public.cms_can_manage_referrals());

CREATE OR REPLACE FUNCTION public.referrals_stamp() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  NEW.updated_at := now();
  IF TG_OP = 'INSERT' THEN NEW.created_by := auth.uid(); NEW.created_at := now(); END IF;
  IF NEW.status = 'certified' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'certified' OR OLD.certification_date IS DISTINCT FROM NEW.certification_date) THEN
    NEW.verified_by := auth.uid(); NEW.verified_at := now();
  ELSIF NEW.status <> 'certified' THEN
    NEW.verified_by := NULL; NEW.verified_at := NULL;
  ELSIF TG_OP = 'UPDATE' THEN
    NEW.verified_by := OLD.verified_by; NEW.verified_at := OLD.verified_at;
  END IF;
  IF NEW.payment_status = 'paid' AND (TG_OP = 'INSERT' OR OLD.payment_status <> 'paid') THEN NEW.paid_at := now();
  ELSIF NEW.payment_status = 'unpaid' THEN NEW.paid_at := NULL;
  ELSIF TG_OP = 'UPDATE' THEN NEW.paid_at := OLD.paid_at; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER referrals_stamp BEFORE INSERT OR UPDATE ON public.referrals FOR EACH ROW EXECUTE FUNCTION public.referrals_stamp();

UPDATE public.cms_user_access SET permissions = permissions || ARRAY['edit_referral','manage_referrals']
WHERE 'publish' = ANY(permissions) AND 'edit_delivery' = ANY(permissions) AND NOT ('edit_referral' = ANY(permissions));