CREATE TABLE public.affiliate_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  partner_code TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.affiliate_partners TO authenticated;
GRANT ALL ON public.affiliate_partners TO service_role;
ALTER TABLE public.affiliate_partners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Partners can view their own account"
  ON public.affiliate_partners FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "Partners can register their own account"
  ON public.affiliate_partners FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admin can view all partner accounts"
  ON public.affiliate_partners FOR SELECT TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'altairwebs24@gmail.com');

CREATE TABLE public.affiliate_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES public.affiliate_partners(id) ON DELETE CASCADE,
  client_name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'paid', 'rejected')),
  commission_amount INTEGER NOT NULL DEFAULT 0 CHECK (commission_amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ
);

GRANT SELECT, INSERT, UPDATE ON public.affiliate_referrals TO authenticated;
GRANT ALL ON public.affiliate_referrals TO service_role;
ALTER TABLE public.affiliate_referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Partners can view their own referrals"
  ON public.affiliate_referrals FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.affiliate_partners p
    WHERE p.id = affiliate_referrals.partner_id AND p.user_id = auth.uid()
  ));
CREATE POLICY "Admin can view all referrals"
  ON public.affiliate_referrals FOR SELECT TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'altairwebs24@gmail.com');
CREATE POLICY "Admin can record referrals"
  ON public.affiliate_referrals FOR INSERT TO authenticated
  WITH CHECK (lower(auth.jwt() ->> 'email') = 'altairwebs24@gmail.com');
CREATE POLICY "Admin can review referrals"
  ON public.affiliate_referrals FOR UPDATE TO authenticated
  USING (lower(auth.jwt() ->> 'email') = 'altairwebs24@gmail.com')
  WITH CHECK (lower(auth.jwt() ->> 'email') = 'altairwebs24@gmail.com');

CREATE INDEX affiliate_referrals_partner_status_idx
  ON public.affiliate_referrals (partner_id, status);

CREATE FUNCTION public.affiliate_commission_for_number(p_number INTEGER)
RETURNS INTEGER
LANGUAGE SQL
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_number BETWEEN 1 AND 50 THEN 100
    WHEN p_number BETWEEN 51 AND 100 THEN 200
    ELSE 0
  END;
$$;

CREATE FUNCTION public.apply_affiliate_referral_reward()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  approved_count INTEGER;
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.status IN ('approved', 'paid') THEN
    IF OLD.status = 'approved' AND NEW.status = 'paid' THEN
      NEW.commission_amount := OLD.commission_amount;
      NEW.approved_at := OLD.approved_at;
      NEW.paid_at := COALESCE(NEW.paid_at, now());
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Approved referrals can only be marked paid.';
  END IF;

  IF NEW.status = 'paid' THEN
    RAISE EXCEPTION 'A referral must be approved before it can be marked paid.';
  ELSIF NEW.status = 'approved' THEN
    PERFORM id FROM public.affiliate_partners WHERE id = NEW.partner_id FOR UPDATE;
    SELECT count(*)::INTEGER INTO approved_count
      FROM public.affiliate_referrals
      WHERE partner_id = NEW.partner_id AND status IN ('approved', 'paid');
    NEW.commission_amount := public.affiliate_commission_for_number(approved_count + 1);
    NEW.approved_at := COALESCE(NEW.approved_at, now());
    NEW.paid_at := NULL;
  ELSE
    NEW.commission_amount := 0;
    NEW.approved_at := NULL;
    NEW.paid_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER affiliate_referral_reward_before_write
  BEFORE INSERT OR UPDATE ON public.affiliate_referrals
  FOR EACH ROW EXECUTE FUNCTION public.apply_affiliate_referral_reward();