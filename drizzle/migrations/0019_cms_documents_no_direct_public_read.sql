DROP POLICY IF EXISTS published_read ON public.cms_documents;
CREATE POLICY published_read ON public.cms_documents FOR SELECT TO authenticated
  USING ((SELECT public.cms_current_role()) IS NOT NULL);
REVOKE SELECT ON public.cms_documents FROM anon;