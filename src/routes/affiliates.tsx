import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, Check, HandCoins, Link2, UserRoundPlus } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { affiliateSignupSchema } from "@/lib/affiliate-schemas";

export const Route = createFileRoute("/affiliates")({
  head: () => ({
    meta: [
      { title: "Affiliate Programme — Altairagency24" },
      { name: "description", content: "Join the Altairagency24 affiliate programme and earn for each new web design client you refer." },
      { property: "og:title", content: "Affiliate Programme — Altairagency24" },
      { property: "og:description", content: "Refer new web design clients and track your partner rewards with Altairagency24." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AffiliatesPage,
});

type ApplicationFields = {
  display_name: string;
  email: string;
  phone: string;
  payout_method: "bank_transfer" | "paypal" | "other";
  promotion_channel: string;
  password: string;
  password_confirmation: string;
};

const steps = [
  { icon: UserRoundPlus, number: "01", title: "Apply", detail: "Create your partner account and share how you plan to promote your link." },
  { icon: Link2, number: "02", title: "Share your link or code", detail: "Send interested businesses to Altairagency24 with your unique referral link." },
  { icon: HandCoins, number: "03", title: "Get paid on deposit", detail: "When a referred client pays a deposit, the commission is approved in your account." },
];

function AffiliatesPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"apply" | "signin">("apply");
  const [fields, setFields] = useState<ApplicationFields>({
    display_name: "",
    email: "",
    phone: "",
    payout_method: "bank_transfer",
    promotion_channel: "",
    password: "",
    password_confirmation: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function updateField(key: keyof ApplicationFields, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === "signin") {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: fields.email.trim(),
          password: fields.password,
        });
        if (signInError) throw signInError;
        if (data.user) navigate({ to: "/affiliate-dashboard" });
        return;
      }

      if (fields.password !== fields.password_confirmation) {
        throw new Error("Your passwords do not match.");
      }

      const parsed = affiliateSignupSchema.safeParse(fields);
      if (!parsed.success) {
        throw new Error("Please check each field and use a password with at least 8 characters.");
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${window.location.origin}/affiliates`,
          data: {
            signup_type: "affiliate",
            display_name: parsed.data.display_name,
            phone: parsed.data.phone,
            payout_method: parsed.data.payout_method,
            promotion_channel: parsed.data.promotion_channel,
          },
        },
      });
      if (signUpError) throw signUpError;

      if (data.session) {
        navigate({ to: "/affiliate-dashboard" });
      } else {
        setNotice("Your application is in. Check your email to confirm your account, then sign in here.");
        setMode("signin");
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Unable to complete your request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />
      <main>
        <section className="border-b border-foreground">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:py-24 md:grid-cols-[1.25fr_.75fr] md:items-end">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-foreground/60">Altairagency24 · Partner programme</p>
              <h1 className="mt-6 text-5xl leading-[0.95] sm:text-7xl md:text-8xl">
                Refer good work.<br /><span className="font-serif-accent font-normal">Earn together.</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-foreground/70">
                Know a business ready for a better website? Introduce them to us and earn a commission when they become a client.
              </p>
              <a href="#apply" className="mt-8 inline-flex items-center gap-2 bg-foreground px-6 py-3.5 text-sm font-semibold uppercase tracking-wider text-background transition hover:opacity-85">
                Apply to become a partner <ArrowRight className="h-4 w-4" />
              </a>
            </div>
            <div className="border-y border-foreground py-6 md:ml-8">
              <p className="text-xs font-semibold uppercase tracking-widest text-foreground/60">Commission per converted client</p>
              <div className="mt-5 grid grid-cols-2 gap-6">
                <div>
                  <p className="text-4xl sm:text-5xl">R50</p>
                  <p className="mt-2 text-sm text-foreground/65">For each of your first five referrals</p>
                </div>
                <div>
                  <p className="text-4xl sm:text-5xl">R100</p>
                  <p className="mt-2 text-sm text-foreground/65">For every referral after your first five</p>
                </div>
              </div>
              <p className="mt-5 border-t border-foreground/20 pt-4 text-sm text-foreground/65">
                Partner-only project pricing is shown after your account is approved.
              </p>
            </div>
          </div>
        </section>

        <section className="border-b border-foreground">
          <div className="mx-auto max-w-7xl px-5 py-16 sm:py-20">
            <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-foreground/60">01 — How it works</p>
            <h2 className="mt-4 text-4xl sm:text-5xl">Three steps. <span className="font-serif-accent">One introduction.</span></h2>
            <ol className="mt-10 grid divide-y divide-foreground border-y border-foreground md:grid-cols-3 md:divide-x md:divide-y-0">
              {steps.map(({ icon: Icon, number, title, detail }) => (
                <li key={number} className="grid content-start gap-5 py-7 md:px-6 md:first:pl-0 md:last:pr-0">
                  <div className="flex items-center justify-between">
                    <Icon className="h-7 w-7" strokeWidth={1.5} />
                    <span className="font-serif-accent text-2xl">{number}</span>
                  </div>
                  <div>
                    <h3 className="text-2xl">{title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-foreground/65">{detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="border-b border-foreground bg-foreground text-background">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:py-20 md:grid-cols-[.8fr_1.2fr]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.25em] opacity-60">02 — Programme rules</p>
              <h2 className="mt-4 text-4xl sm:text-5xl">Clear from <span className="font-serif-accent">day one.</span></h2>
            </div>
            <div className="divide-y divide-background/20 border-y border-background/20">
              {[
                ["What counts as a referral?", "A prospective client sends a quote request using your partner link or code."],
                ["When is commission approved?", "After the referred client pays a deposit, the agency confirms the conversion in your account."],
                ["How are referrals tracked?", "A link click stores your code in the visitor’s browser for 60 days. The quote form also accepts the code directly."],
                ["When can I see project pricing?", "The R1,700 website price is visible only to signed-in partners whose applications are approved."],
                ["Are payouts automatic?", "Your approved and paid commissions are tracked in your dashboard. The payout preference is collected with your application."],
              ].map(([question, answer]) => (
                <details key={question} className="group py-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-lg font-semibold">
                    {question}<span className="font-serif-accent text-2xl transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed opacity-70">{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="apply" className="border-b border-foreground">
          <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:py-20 md:grid-cols-[.8fr_1.2fr]">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-foreground/60">03 — Get started</p>
              <h2 className="mt-4 text-4xl sm:text-5xl">Apply to become a <span className="font-serif-accent">partner.</span></h2>
              <p className="mt-5 max-w-md text-foreground/65">
                Create your account with the details we’ll use to review your application and record your preferred payout method.
              </p>
              <ul className="mt-8 grid gap-3 text-sm text-foreground/70">
                <li className="flex items-center gap-2"><Check className="h-4 w-4" /> Unique partner code and share link</li>
                <li className="flex items-center gap-2"><Check className="h-4 w-4" /> Private pricing after approval</li>
                <li className="flex items-center gap-2"><Check className="h-4 w-4" /> Referral and payout status in one place</li>
              </ul>
            </div>
            <div>
              <div className="mb-6 flex border-b border-foreground" role="tablist" aria-label="Partner account">
                <button type="button" role="tab" aria-selected={mode === "apply"} onClick={() => { setMode("apply"); setError(null); setNotice(null); }} className={`border-b-2 px-4 py-3 text-xs font-semibold uppercase tracking-widest ${mode === "apply" ? "border-foreground" : "border-transparent text-foreground/55"}`}>
                  Apply
                </button>
                <button type="button" role="tab" aria-selected={mode === "signin"} onClick={() => { setMode("signin"); setError(null); setNotice(null); }} className={`border-b-2 px-4 py-3 text-xs font-semibold uppercase tracking-widest ${mode === "signin" ? "border-foreground" : "border-transparent text-foreground/55"}`}>
                  Partner sign in
                </button>
              </div>
              <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
                {mode === "apply" && (
                  <>
                    <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider sm:col-span-2">
                      Name
                      <Input required maxLength={100} autoComplete="name" value={fields.display_name} onChange={(event) => updateField("display_name", event.target.value)} />
                    </label>
                  </>
                )}
                <label className={`grid gap-1.5 text-xs font-semibold uppercase tracking-wider ${mode === "apply" ? "sm:col-span-2" : "sm:col-span-2"}`}>
                  Email
                  <Input required type="email" maxLength={255} autoComplete="email" value={fields.email} onChange={(event) => updateField("email", event.target.value)} />
                </label>
                {mode === "apply" && (
                  <>
                    <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider sm:col-span-2">
                      WhatsApp / Phone
                      <Input required type="tel" minLength={6} maxLength={40} autoComplete="tel" value={fields.phone} onChange={(event) => updateField("phone", event.target.value)} />
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider sm:col-span-2">
                      Preferred payout method
                      <Select value={fields.payout_method} onValueChange={(value) => updateField("payout_method", value)}>
                        <SelectTrigger aria-label="Preferred payout method"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="bank_transfer">Bank transfer / EFT</SelectItem>
                          <SelectItem value="paypal">PayPal</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                    </label>
                    <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider sm:col-span-2">
                      Promotion channel
                      <Input required minLength={2} maxLength={120} placeholder="For example: social media, referrals, or a community" value={fields.promotion_channel} onChange={(event) => updateField("promotion_channel", event.target.value)} />
                    </label>
                  </>
                )}
                <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider sm:col-span-2">
                  Password
                  <Input required type="password" minLength={8} maxLength={72} autoComplete={mode === "apply" ? "new-password" : "current-password"} value={fields.password} onChange={(event) => updateField("password", event.target.value)} />
                </label>
                {mode === "apply" && (
                  <label className="grid gap-1.5 text-xs font-semibold uppercase tracking-wider sm:col-span-2">
                    Confirm password
                    <Input required type="password" minLength={8} maxLength={72} autoComplete="new-password" value={fields.password_confirmation} onChange={(event) => updateField("password_confirmation", event.target.value)} />
                  </label>
                )}
                {notice && <p role="status" className="text-sm text-foreground/70 sm:col-span-2">{notice}</p>}
                {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{error}</p>}
                <Button type="submit" disabled={busy} className="sm:col-span-2">
                  {busy ? "Please wait…" : mode === "apply" ? "Apply & create account" : "Sign in"}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}