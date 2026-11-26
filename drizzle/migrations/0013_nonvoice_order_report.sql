CREATE TABLE public.nonvoice_order_imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  file_name text NOT NULL,
  uploaded_by uuid NOT NULL,
  uploader_email text,
  rows_total int NOT NULL DEFAULT 0,
  inserted int NOT NULL DEFAULT 0,
  updated int NOT NULL DEFAULT 0,
  skipped int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.nonvoice_order_imports TO authenticated;
GRANT ALL ON public.nonvoice_order_imports TO service_role;
ALTER TABLE public.nonvoice_order_imports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read imports" ON public.nonvoice_order_imports FOR SELECT TO authenticated USING (public.cms_current_role() IN ('super_admin','content_admin'));
CREATE POLICY "Admins add imports" ON public.nonvoice_order_imports FOR INSERT TO authenticated WITH CHECK (public.cms_current_role() IN ('super_admin','content_admin') AND uploaded_by = auth.uid());
CREATE POLICY "Admins update imports" ON public.nonvoice_order_imports FOR UPDATE TO authenticated USING (public.cms_current_role() IN ('super_admin','content_admin'));

CREATE TABLE public.nonvoice_orders (
  invoice text PRIMARY KEY,
  author_id text NOT NULL,
  author_eid text,
  order_created_at timestamptz NOT NULL,
  status text NOT NULL,
  sub_status text,
  import_id uuid REFERENCES public.nonvoice_order_imports(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nonvoice_orders_author_idx ON public.nonvoice_orders (author_id, order_created_at);
GRANT SELECT, INSERT, UPDATE ON public.nonvoice_orders TO authenticated;
GRANT ALL ON public.nonvoice_orders TO service_role;
ALTER TABLE public.nonvoice_orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read orders" ON public.nonvoice_orders FOR SELECT TO authenticated USING (public.cms_current_role() IN ('super_admin','content_admin'));
CREATE POLICY "Admins add orders" ON public.nonvoice_orders FOR INSERT TO authenticated WITH CHECK (public.cms_current_role() IN ('super_admin','content_admin'));
CREATE POLICY "Admins update orders" ON public.nonvoice_orders FOR UPDATE TO authenticated USING (public.cms_current_role() IN ('super_admin','content_admin'));