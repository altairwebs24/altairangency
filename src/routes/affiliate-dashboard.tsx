import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { ArrowRight, Check, Copy, LogOut, Share2 } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { totalCommissionForReferralCount } from "@/lib/affiliate-commission";
import { canViewPartnerPricing } from "@/lib/affiliate-access";

export const Route = createFileRoute("/affiliate-dashboard")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Partner Dashboard — Altairagency24" },
      { name: "description", content: "View your Altairagency24 partner link, private project pricing, referrals, and tracked commissions." },
      { property: "og:title", content: "Partner Dashboard — Altairagency24" },
      { property: "og:description", content: "Your partner link, referral activity, and approved commissions." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AffiliateDashboardPage,
});

const money = new Intl.NumberFormat("en-ZA", {
  style: "currency",
  currency: "ZAR",
  maximumFractionDigits: 0,
});

function AffiliateDashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [projectValue, setProjectValue] = useState(0);

  useEffect(() => {
    let active = true;
    setOrigin(window.location.origin);
    supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUser(data.user);
      setChecking(false);
      if (!data.user) navigate({ to: "/affiliates" });
    });
    return () => { active = false; };
  }, [navigate]);

  const partnerQuery = useQuery({
    queryKey: ["affiliate-partner", user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("affiliate_partners")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const partner = partnerQuery.data as Tables<"affiliate_partners"> | null | undefined;
  const pricingQuery = useQuery({
    queryKey: ["affiliate-private-pricing", partner?.id],
    enabled: Boolean(partner && canViewPartnerPricing(partner.status)),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("affiliate_program_settings")
        .select("project_price")
        .eq("id", true)
        .maybeSingle();
      if (error) throw error;
      return data?.project_price ?? null;
    },
  });
  const projectPrice = pricingQuery.data ?? null;
  useEffect(() => {
    if (typeof projectPrice === "number" && projectValue === 0) setProjectValue(projectPrice);
  }, [projectPrice, projectValue]);

  const referralsQuery = useQuery({
    queryKey: ["affiliate-referrals", partner?.id],
    enabled: Boolean(partner?.id),
    queryFn: async () => {
      if (!partner) return [];
      const { data, error } = await supabase
        .from("affiliate_referrals")
        .select("id, client_name, status, commission_amount, created_at, approved_at, paid_at")
        .eq("partner_id", partner.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  async function copyAffiliateLink() {
    if (!partner) return;
    const url = `${origin}/?ref=${encodeURIComponent(partner.partner_code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/affiliates", replace: true });
  }

  const referrals = referralsQuery.data ?? [];
  const earned = referrals
    .filter((referral) => referral.status === "approved" || referral.status === "paid")
    .reduce((total, referral) => total + referral.commission_amount, 0);
  const paid = referrals
    .filter((referral) => referral.status === "paid")
    .reduce((total, referral) => total + referral.commission_amount, 0);
  const awaitingPayout = earned - paid;
  const estimatedClients = projectPrice && projectValue ? Math.round(projectValue / projectPrice) : 0;
  const estimatedCommission = totalCommissionForReferralCount(estimatedClients);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main className="mx-auto min-h-[65vh] max-w-7xl px-5 py-10 sm:py-16">
        <div className="flex flex-wrap items-start justify-between gap-5 border-b border-foreground pb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-foreground/60">Altairagency24 · Partner account</p>
            <h1 className="mt-3 text-4xl sm:text-5xl">Partner <span className="font-serif-accent">dashboard.</span></h1>
            {user?.email && <p className="mt-2 text-sm text-foreground/60">{user.email}</p>}
          </div>
          <Button variant="outline" onClick={handleSignOut}><LogOut className="h-4 w-4" /> Sign out</Button>
        </div>

        {checking || partnerQuery.isLoading ? (
          <p className="py-16 text-sm text-foreground/60">Loading your partner account…</p>
        ) : partnerQuery.error ? (
          <p role="alert" className="py-16 text-sm text-destructive">Your account details could not be loaded. Please try again.</p>
        ) : !partner ? (
          <div className="py-16">
            <h2 className="text-2xl">No partner application found</h2>
            <p className="mt-2 text-foreground/65">Apply with a partner account to access referral tools.</p>
            <Button asChild className="mt-5"><Link to="/affiliates">Open affiliate programme <ArrowRight className="h-4 w-4" /></Link></Button>
          </div>
        ) : partner.status === "pending" ? (
          <section className="max-w-2xl py-16">
            <p className="text-xs font-semibold uppercase tracking-widest text-foreground/60">Application received</p>
            <h2 className="mt-4 text-3xl">Thanks, {partner.display_name}.</h2>
            <p className="mt-4 leading-relaxed text-foreground/70">Your partner account is awaiting review. Your link and partner-only project pricing will appear here after approval.</p>
          </section>
        ) : partner.status === "rejected" ? (
          <section className="max-w-2xl py-16">
            <p className="text-xs font-semibold uppercase tracking-widest text-foreground/60">Application status</p>
            <h2 className="mt-4 text-3xl">Your application was not approved.</h2>
            <p className="mt-4 text-foreground/70">If you think this is a mistake, contact {" "}<a className="underline" href="mailto:Altairwebs24@gmail.com">Altairagency24</a>.</p>
          </section>
        ) : !canViewPartnerPricing(partner.status) ? (
          <section className="max-w-2xl py-16">
            <p className="text-xs font-semibold uppercase tracking-widest text-foreground/60">Application status</p>
            <h2 className="mt-4 text-3xl">Partner access is not available yet.</h2>
          </section>
        ) : (
          <div className="py-8">
            <section className="grid gap-0 border-y border-foreground sm:grid-cols-3 sm:divide-x sm:divide-foreground">
              {[
                ["Approved commission", money.format(earned)],
                ["Marked paid", money.format(paid)],
                ["Approved, unpaid", money.format(awaitingPayout)],
              ].map(([label, amount]) => (
                <div key={label} className="border-b border-foreground py-5 sm:border-b-0 sm:px-5 sm:first:pl-0 sm:last:pr-0">
                  <p className="text-xs font-semibold uppercase tracking-widest text-foreground/55">{label}</p>
                  <p className="mt-2 text-3xl">{amount}</p>
                </div>
              ))}
            </section>

            <section className="mt-10 grid gap-10 md:grid-cols-[1fr_1fr]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-foreground/55">Your referral link</p>
                <h2 className="mt-3 text-2xl">Share your introduction.</h2>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <code className="max-w-full break-all border border-foreground/25 px-3 py-2 text-sm">
                    {origin ? `${origin}/?ref=${partner.partner_code}` : `/?ref=${partner.partner_code}`}
                  </code>
                  <Button onClick={copyAffiliateLink} aria-label="Copy referral link">
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? "Copied" : "Copy link"}
                  </Button>
                </div>
                <p className="mt-3 text-sm text-foreground/60">Your code is <strong className="font-semibold text-foreground">{partner.partner_code}</strong>. Referral links are saved in a visitor’s browser for 60 days.</p>
              </div>

              <div className="border-l border-foreground pl-6">
                <p className="text-xs font-semibold uppercase tracking-widest text-foreground/55">Partner-only project price</p>
                <p className="mt-3 text-5xl">{typeof projectPrice === "number" ? money.format(projectPrice) : "Loading…"}</p>
                <p className="mt-2 text-sm text-foreground/60">Website project price for referred clients.</p>
              </div>
            </section>

            {typeof projectPrice === "number" && projectPrice > 0 && <section className="mt-14 border-t border-foreground pt-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-foreground/55">Commission calculator</p>
                  <h2 className="mt-2 text-2xl">Model client project value</h2>
                </div>
                <p className="text-sm text-foreground/65">Using your partner-only website price</p>
              </div>
              <label className="mt-8 block max-w-3xl">
                <span className="flex flex-wrap justify-between gap-2 text-sm font-semibold">
                  <span>Total website project value</span><span>{money.format(projectValue)}</span>
                </span>
                <input
                  type="range"
                  min={projectPrice}
                  max={projectPrice * 25}
                  step={projectPrice}
                  value={projectValue || projectPrice}
                  onChange={(event) => setProjectValue(Number(event.target.value))}
                  aria-label="Total website project value"
                  className="mt-4 w-full accent-foreground"
                />
              </label>
              <div className="mt-6 grid max-w-3xl gap-6 border-y border-foreground py-5 sm:grid-cols-2">
                <div><p className="text-xs uppercase tracking-widest text-foreground/55">Converted clients</p><p className="mt-1 text-2xl">{estimatedClients}</p></div>
                <div><p className="text-xs uppercase tracking-widest text-foreground/55">Estimated commission</p><p className="mt-1 text-2xl">{money.format(estimatedCommission)}</p></div>
              </div>
              <p className="mt-3 max-w-3xl text-xs leading-relaxed text-foreground/55">Estimate uses the current R50 first-five, then R100 per converted referral schedule. Commissions are approved after the referred client’s deposit is confirmed.</p>
            </section>}

            <section className="mt-14 border-t border-foreground pt-8">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-foreground/55">Referral activity</p>
                  <h2 className="mt-2 text-2xl">Your referrals</h2>
                </div>
                <Share2 className="h-5 w-5" />
              </div>
              {referralsQuery.error ? (
                <p role="alert" className="mt-5 text-sm text-destructive">Referral history could not be loaded.</p>
              ) : referrals.length === 0 ? (
                <p className="mt-5 border-y border-foreground/20 py-5 text-sm text-foreground/60">No referrals yet. Share your link to get started.</p>
              ) : (
                <div className="mt-5 divide-y divide-foreground/20 border-y border-foreground/20">
                  {referrals.map((referral) => (
                    <div key={referral.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                      <div><p className="font-semibold">{referral.client_name}</p><p className="text-xs text-foreground/55">{new Date(referral.created_at).toLocaleDateString("en-ZA")}</p></div>
                      <span className="text-xs uppercase tracking-widest text-foreground/60">{referral.status === "approved" ? "Deposit confirmed" : referral.status}</span>
                      <span className="font-semibold">{money.format(referral.commission_amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}