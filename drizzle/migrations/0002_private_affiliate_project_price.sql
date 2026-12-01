CREATE TABLE public.affiliate_program_settings (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  project_price INTEGER NOT NULL CHECK (project_price > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.affiliate_program_settings TO authenticated;
GRANT ALL ON public.affiliate_program_settings TO service_role;
ALTER TABLE public.affiliate_program_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Approved partners and agency owner can view private pricing"
  ON public.affiliate_program_settings FOR SELECT TO authenticated
  USING (
    lower((select auth.jwt() ->> 'email')) = 'altairwebs24@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.affiliate_partners partner
      WHERE partner.user_id = (select auth.uid())
        AND partner.status = 'approved'
    )
  );
INSERT INTO public.affiliate_program_settings (id, project_price)
VALUES (TRUE, 1700);