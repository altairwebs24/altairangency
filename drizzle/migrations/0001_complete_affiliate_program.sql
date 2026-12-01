ALTER TABLE public.affiliate_partners
  ADD COLUMN email TEXT,
  ADD COLUMN phone TEXT,
  ADD COLUMN payout_method TEXT,
  ADD COLUMN promotion_channel TEXT,
  ADD COLUMN status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected'));

CREATE TABLE public.contact_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  referral_code TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT contact_submissions_name_length CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
  CONSTRAINT contact_submissions_email_length CHECK (char_length(btrim(email)) BETWEEN 3 AND 255),
  CONSTRAINT contact_submissions_phone_length CHECK (char_length(phone) <= 40),
  CONSTRAINT contact_submissions_message_length CHECK (char_length(btrim(message)) BETWEEN 10 AND 1500),
  CONSTRAINT contact_submissions_referral_code_format CHECK (referral_code IS NULL OR referral_code ~ '^[A-Za-z0-9-]{4,32}$')
);
GRANT INSERT ON public.contact_submissions TO anon;
GRANT INSERT, SELECT, UPDATE ON public.contact_submissions TO authenticated;
GRANT ALL ON public.contact_submissions TO service_role;
ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can submit a quote request"
  ON public.contact_submissions FOR INSERT TO anon, authenticated
  WITH CHECK (
    char_length(btrim(name)) BETWEEN 2 AND 100
    AND char_length(btrim(email)) BETWEEN 3 AND 255
    AND email ~* '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    AND char_length(phone) <= 40
    AND char_length(btrim(message)) BETWEEN 10 AND 1500
    AND (referral_code IS NULL OR referral_code ~ '^[A-Za-z0-9-]{4,32}$')
  );
CREATE POLICY "Agency owner can view quote requests"
  ON public.contact_submissions FOR SELECT TO authenticated
  USING (lower((select auth.jwt() ->> 'email')) = 'altairwebs24@gmail.com');
CREATE POLICY "Agency owner can update quote request status"
  ON public.contact_submissions FOR UPDATE TO authenticated
  USING (lower((select auth.jwt() ->> 'email')) = 'altairwebs24@gmail.com')
  WITH CHECK (lower((select auth.jwt() ->> 'email')) = 'altairwebs24@gmail.com');
CREATE INDEX contact_submissions_created_at_idx ON public.contact_submissions (created_at DESC);
CREATE INDEX contact_submissions_referral_code_idx ON public.contact_submissions (referral_code) WHERE referral_code IS NOT NULL;

ALTER TABLE public.affiliate_referrals
  ADD COLUMN contact_submission_id UUID REFERENCES public.contact_submissions(id) ON DELETE SET NULL;
CREATE INDEX affiliate_referrals_contact_submission_id_idx
  ON public.affiliate_referrals (contact_submission_id);

DROP POLICY "Partners can register their own account" ON public.affiliate_partners;
REVOKE INSERT ON public.affiliate_partners FROM authenticated;
GRANT UPDATE ON public.affiliate_partners TO authenticated;
DROP POLICY "Partners can view their own account" ON public.affiliate_partners;
DROP POLICY "Admin can view all partner accounts" ON public.affiliate_partners;
CREATE POLICY "Partners and agency owner can view partner accounts"
  ON public.affiliate_partners FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id OR lower((select auth.jwt() ->> 'email')) = 'altairwebs24@gmail.com');
CREATE POLICY "Agency owner can review partner applications"
  ON public.affiliate_partners FOR UPDATE TO authenticated
  USING (lower((select auth.jwt() ->> 'email')) = 'altairwebs24@gmail.com')
  WITH CHECK (lower((select auth.jwt() ->> 'email')) = 'altairwebs24@gmail.com');

DROP POLICY "Partners can view their own referrals" ON public.affiliate_referrals;
DROP POLICY "Admin can view all referrals" ON public.affiliate_referrals;
CREATE POLICY "Partners and agency owner can view referrals"
  ON public.affiliate_referrals FOR SELECT TO authenticated
  USING (
    lower((select auth.jwt() ->> 'email')) = 'altairwebs24@gmail.com'
    OR EXISTS (
      SELECT 1 FROM public.affiliate_partners p
      WHERE p.id = affiliate_referrals.partner_id AND p.user_id = (select auth.uid())
    )
  );

CREATE OR REPLACE FUNCTION public.affiliate_commission_for_number(p_number INTEGER)
RETURNS INTEGER
LANGUAGE SQL
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN p_number BETWEEN 1 AND 5 THEN 50
    WHEN p_number >= 6 THEN 100
    ELSE 0
  END;
$$;

CREATE OR REPLACE FUNCTION public.apply_affiliate_referral_reward()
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

CREATE OR REPLACE FUNCTION public.create_affiliate_referral_from_quote()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  matched_partner_id UUID;
BEGIN
  IF NEW.referral_code IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT id INTO matched_partner_id
    FROM public.affiliate_partners
    WHERE lower(partner_code) = lower(NEW.referral_code)
      AND status = 'approved'
    LIMIT 1;

  IF matched_partner_id IS NOT NULL THEN
    INSERT INTO public.affiliate_referrals (partner_id, client_name, status, commission_amount, contact_submission_id)
    VALUES (matched_partner_id, NEW.name, 'pending', 0, NEW.id);
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER create_affiliate_referral_from_quote_after_insert
  AFTER INSERT ON public.contact_submissions
  FOR EACH ROW EXECUTE FUNCTION public.create_affiliate_referral_from_quote();

CREATE OR REPLACE FUNCTION public.handle_affiliate_signup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  signup_data JSONB := NEW.raw_user_meta_data;
  signup_name TEXT;
  signup_phone TEXT;
  signup_payout TEXT;
  signup_channel TEXT;
BEGIN
  IF signup_data ->> 'signup_type' IS DISTINCT FROM 'affiliate' THEN
    RETURN NEW;
  END IF;

  signup_name := btrim(coalesce(signup_data ->> 'display_name', ''));
  signup_phone := btrim(coalesce(signup_data ->> 'phone', ''));
  signup_payout := coalesce(signup_data ->> 'payout_method', '');
  signup_channel := btrim(coalesce(signup_data ->> 'promotion_channel', ''));

  IF char_length(signup_name) NOT BETWEEN 2 AND 100
    OR char_length(signup_phone) NOT BETWEEN 6 AND 40
    OR signup_payout NOT IN ('bank_transfer', 'paypal', 'other')
    OR char_length(signup_channel) NOT BETWEEN 2 AND 120
    OR NEW.email IS NULL THEN
    RAISE EXCEPTION 'Affiliate application details are invalid.';
  END IF;

  INSERT INTO public.affiliate_partners (
    user_id, partner_code, display_name, email, phone, payout_method, promotion_channel, status
  ) VALUES (
    NEW.id,
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
    signup_name,
    lower(NEW.email),
    signup_phone,
    signup_payout,
    signup_channel,
    'pending'
  );
  RETURN NEW;
END;
$$;
CREATE TRIGGER handle_affiliate_signup_after_auth_insert
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_affiliate_signup();

REVOKE EXECUTE ON FUNCTION public.create_affiliate_referral_from_quote() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_affiliate_signup() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.apply_affiliate_referral_reward() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_affiliate_referral_from_quote() TO service_role;
GRANT EXECUTE ON FUNCTION public.handle_affiliate_signup() TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_affiliate_referral_reward() TO service_role;