CREATE TABLE public.nuport_public_lookups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_hash text NOT NULL CHECK (length(ip_hash) <= 128),
  invoice text NOT NULL CHECK (length(invoice) <= 60),
  ok boolean NOT NULL DEFAULT false,
  looked_up_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX nuport_public_lookups_ip_idx ON public.nuport_public_lookups (ip_hash, looked_up_at DESC);
CREATE INDEX nuport_public_lookups_invoice_idx ON public.nuport_public_lookups (invoice, looked_up_at DESC);
GRANT ALL ON public.nuport_public_lookups TO service_role;
ALTER TABLE public.nuport_public_lookups ENABLE ROW LEVEL SECURITY;