GRANT SELECT ON public.cms_documents TO anon;
DROP POLICY IF EXISTS published_read ON public.cms_documents;
CREATE POLICY published_read ON public.cms_documents FOR SELECT TO anon, authenticated USING (true);