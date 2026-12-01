import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { ADMIN_EMAIL, THUMBNAIL_BUCKET, screenshotUrl, type Project } from "@/lib/portfolio-data";
import { ArrowUp, ArrowDown, Trash2, Plus, LogOut, Loader2, ExternalLink, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/integrations/supabase/types";

type Partner = Tables<"affiliate_partners">;
type AffiliateReferral = Tables<"affiliate_referrals">;
type ContactSubmission = Tables<"contact_submissions">;

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Admin — Altairagency24" },
      { name: "description", content: "Manage Altairagency24 portfolio projects, affiliate applications, referrals, and quote requests." },
      { property: "og:title", content: "Admin — Altairagency24" },
      { property: "og:description", content: "Private management for the Altairagency24 website and partner programme." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        navigate({ to: "/auth" });
        return;
      }
      setUser(data.user);
      setChecking(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      if (!session) navigate({ to: "/auth" });
    });
    return () => sub.subscription.unsubscribe();
  }, [navigate]);

  if (checking || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isAdmin = user.email?.toLowerCase() === ADMIN_EMAIL;
  if (!isAdmin) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="text-xl font-bold">Not authorised</h1>
        <p className="text-sm text-muted-foreground">
          Signed in as {user.email}. Only {ADMIN_EMAIL} can manage projects.
        </p>
        <button
          onClick={async () => {
            await supabase.auth.signOut();
            navigate({ to: "/auth" });
          }}
          className="rounded-md border border-border px-4 py-2 text-sm"
        >
          Sign out
        </button>
      </div>
    );
  }

  return <AdminDashboard email={user.email ?? ""} />;
}

function AdminDashboard({ email }: { email: string }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [section, setSection] = useState<"projects" | "partners" | "referrals" | "leads">("projects");

  const { data: projects = [], refetch } = useQuery({
    queryKey: ["admin-projects"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("id, title, url, description, sort_order, thumbnail_url")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Project[];
    },
  });

  const { data: partners = [], refetch: refetchPartners } = useQuery<Partner[]>({
    queryKey: ["admin-affiliate-partners"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("affiliate_partners")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: referrals = [], refetch: refetchReferrals } = useQuery<AffiliateReferral[]>({
    queryKey: ["admin-affiliate-referrals"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("affiliate_referrals")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: submissions = [], refetch: refetchSubmissions } = useQuery<ContactSubmission[]>({
    queryKey: ["admin-contact-submissions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contact_submissions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw error;
      return data ?? [];
    },
  });

  async function updatePartnerStatus(partner: Partner, status: "approved" | "rejected") {
    const { error } = await supabase.from("affiliate_partners").update({ status }).eq("id", partner.id);
    if (error) { alert(error.message); return; }
    await refetchPartners();
  }

  async function updateReferralStatus(referral: AffiliateReferral, status: "approved" | "paid" | "rejected") {
    const { error } = await supabase.from("affiliate_referrals").update({ status }).eq("id", referral.id);
    if (error) { alert(error.message); return; }
    await refetchReferrals();
  }

  async function updateSubmissionStatus(submission: ContactSubmission, status: "contacted" | "closed") {
    const { error } = await supabase.from("contact_submissions").update({ status }).eq("id", submission.id);
    if (error) { alert(error.message); return; }
    await refetchSubmissions();
  }

  async function uploadThumb(p: Project, file: File) {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${p.id}-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from(THUMBNAIL_BUCKET)
      .upload(path, file, { upsert: true, contentType: file.type });
    if (upErr) { alert(upErr.message); return; }
    // Remove old file if it was a storage path
    if (p.thumbnail_url && !/^https?:\/\//i.test(p.thumbnail_url)) {
      await supabase.storage.from(THUMBNAIL_BUCKET).remove([p.thumbnail_url]);
    }
    const { error } = await supabase.from("projects").update({ thumbnail_url: path }).eq("id", p.id);
    if (error) { alert(error.message); return; }
    await refetch();
    qc.invalidateQueries({ queryKey: ["projects"] });
  }

  async function clearThumb(p: Project) {
    if (p.thumbnail_url && !/^https?:\/\//i.test(p.thumbnail_url)) {
      await supabase.storage.from(THUMBNAIL_BUCKET).remove([p.thumbnail_url]);
    }
    await supabase.from("projects").update({ thumbnail_url: null }).eq("id", p.id);
    await refetch();
    qc.invalidateQueries({ queryKey: ["projects"] });
  }

  async function addProject(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const maxOrder = projects.reduce((m, p) => Math.max(m, p.sort_order), 0);
      const { error } = await supabase.from("projects").insert({
        title,
        url,
        description: description || null,
        sort_order: maxOrder + 10,
      });
      if (error) throw error;
      setTitle("");
      setUrl("");
      setDescription("");
      await refetch();
      qc.invalidateQueries({ queryKey: ["projects"] });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to add");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("Delete this project?")) return;
    const { error } = await supabase.from("projects").delete().eq("id", id);
    if (error) alert(error.message);
    await refetch();
    qc.invalidateQueries({ queryKey: ["projects"] });
  }

  async function move(p: Project, dir: -1 | 1) {
    const idx = projects.findIndex((x) => x.id === p.id);
    const swapWith = projects[idx + dir];
    if (!swapWith) return;
    await Promise.all([
      supabase.from("projects").update({ sort_order: swapWith.sort_order }).eq("id", p.id),
      supabase.from("projects").update({ sort_order: p.sort_order }).eq("id", swapWith.id),
    ]);
    await refetch();
    qc.invalidateQueries({ queryKey: ["projects"] });
  }

  return (
    <div className="min-h-screen bg-secondary/30">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-sm font-semibold">← Back to site</Link>
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="hidden sm:inline">{email}</span>
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                navigate({ to: "/auth" });
              }}
              className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs"
            >
              <LogOut className="h-3 w-3" /> Sign out
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-4xl px-4 py-8">
        <h1 className="text-2xl font-bold">Agency management</h1>
        <p className="mt-1 text-sm text-muted-foreground">Manage projects, partner applications, referrals, and quote requests.</p>

        <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Management sections">
          {([
            ["projects", "Projects"],
            ["partners", "Partners"],
            ["referrals", "Referrals"],
            ["leads", "Quote requests"],
          ] as const).map(([key, label]) => (
            <Button key={key} type="button" size="sm" variant={section === key ? "default" : "outline"} role="tab" aria-selected={section === key} onClick={() => setSection(key)}>
              {label}
            </Button>
          ))}
        </div>

        {section === "projects" && <>
        <h2 className="mt-6 text-lg font-semibold">Manage portfolio</h2>
        <form onSubmit={addProject} className="mt-3 space-y-3 rounded-md border border-border bg-background p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="Project name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            <input
              required
              type="url"
              placeholder="https://project-url.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <input
            placeholder="Short description (optional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          {err && <p className="text-xs text-destructive">{err}</p>}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-md bg-foreground px-4 py-2 text-sm font-semibold text-background disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Add project
          </button>
        </form>

        <div className="mt-6 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-background">
          {projects.length === 0 && (
            <div className="p-6 text-center text-sm text-muted-foreground">No projects yet.</div>
          )}
          {projects.map((p, i) => (
            <ProjectRow
              key={p.id}
              p={p}
              first={i === 0}
              last={i === projects.length - 1}
              onMove={move}
              onDelete={remove}
              onUpload={uploadThumb}
              onClearThumb={clearThumb}
            />
          ))}
        </div>
        </>}

        {section === "partners" && (
          <section className="mt-6">
            <h2 className="text-lg font-semibold">Partner applications</h2>
            <p className="mt-1 text-sm text-muted-foreground">Approve an application to reveal partner pricing and activate its referral code.</p>
            {partners.length === 0 ? <p className="mt-5 border-y border-border py-5 text-sm text-muted-foreground">No partner applications yet.</p> : (
              <div className="mt-4 divide-y divide-border border-y border-border">
                {partners.map((partner) => (
                  <article key={partner.id} className="grid gap-4 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{partner.display_name}</h3>
                        <span className="text-[11px] uppercase tracking-widest text-muted-foreground">{partner.status}</span>
                      </div>
                      <p className="mt-1 break-all text-sm text-muted-foreground">{partner.email ?? "No email saved"} · {partner.phone ?? "No phone saved"}</p>
                      <p className="mt-1 text-xs text-muted-foreground">Payout: {partner.payout_method?.replaceAll("_", " ") ?? "—"} · Channel: {partner.promotion_channel ?? "—"}</p>
                      {partner.status === "approved" && <p className="mt-2 text-xs">Partner code: <code>{partner.partner_code}</code></p>}
                    </div>
                    {partner.status === "pending" && (
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => updatePartnerStatus(partner, "approved")}>Approve partner</Button>
                        <Button size="sm" variant="outline" onClick={() => updatePartnerStatus(partner, "rejected")}>Decline</Button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {section === "referrals" && (
          <section className="mt-6">
            <h2 className="text-lg font-semibold">Referred leads and payouts</h2>
            <p className="mt-1 text-sm text-muted-foreground">Confirm a deposit before approving a referral; the database sets its commission automatically.</p>
            {referrals.length === 0 ? <p className="mt-5 border-y border-border py-5 text-sm text-muted-foreground">No referred leads yet.</p> : (
              <div className="mt-4 divide-y divide-border border-y border-border">
                {referrals.map((referral) => {
                  const partner = partners.find((item) => item.id === referral.partner_id);
                  return (
                    <article key={referral.id} className="grid gap-3 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
                      <div>
                        <h3 className="font-semibold">{referral.client_name}</h3>
                        <p className="mt-1 text-xs text-muted-foreground">Partner: {partner?.display_name ?? "Partner account"} · {referral.status} · {new Date(referral.created_at).toLocaleDateString("en-ZA")}</p>
                        <p className="mt-1 text-sm">Commission: R{referral.commission_amount}</p>
                      </div>
                      {referral.status === "pending" && (
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" onClick={() => updateReferralStatus(referral, "approved")}>Confirm deposit</Button>
                          <Button size="sm" variant="outline" onClick={() => updateReferralStatus(referral, "rejected")}>Reject</Button>
                        </div>
                      )}
                      {referral.status === "approved" && <Button size="sm" variant="outline" onClick={() => updateReferralStatus(referral, "paid")}>Mark paid</Button>}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {section === "leads" && (
          <section className="mt-6">
            <h2 className="text-lg font-semibold">Quote requests</h2>
            <p className="mt-1 text-sm text-muted-foreground">New website requests are stored here. Referral codes are connected to approved partner accounts.</p>
            {submissions.length === 0 ? <p className="mt-5 border-y border-border py-5 text-sm text-muted-foreground">No quote requests yet.</p> : (
              <div className="mt-4 divide-y divide-border border-y border-border">
                {submissions.map((submission) => (
                  <article key={submission.id} className="py-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">{submission.name}</h3>
                        <p className="mt-1 break-all text-sm text-muted-foreground">{submission.email} · {submission.phone || "No phone provided"}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{new Date(submission.created_at).toLocaleString("en-ZA")} · {submission.status}{submission.referral_code ? ` · Code ${submission.referral_code}` : ""}</p>
                      </div>
                      <div className="flex gap-2">
                        {submission.status === "new" && <Button size="sm" variant="outline" onClick={() => updateSubmissionStatus(submission, "contacted")}>Mark contacted</Button>}
                        {submission.status !== "closed" && <Button size="sm" variant="outline" onClick={() => updateSubmissionStatus(submission, "closed")}>Close</Button>}
                      </div>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm text-foreground/80">{submission.message}</p>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function ProjectRow({
  p, first, last, onMove, onDelete, onUpload, onClearThumb,
}: {
  p: Project;
  first: boolean;
  last: boolean;
  onMove: (p: Project, dir: -1 | 1) => void;
  onDelete: (id: string) => void;
  onUpload: (p: Project, file: File) => Promise<void>;
  onClearThumb: (p: Project) => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const preview = p.thumbnail_url && /^https?:\/\//i.test(p.thumbnail_url)
    ? p.thumbnail_url
    : screenshotUrl(p.url);
  return (
    <div className="flex items-center gap-3 p-4">
      <div className="h-14 w-20 shrink-0 overflow-hidden rounded border border-border bg-secondary">
        <img src={preview} alt="" className="h-full w-full object-cover object-top" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate font-semibold">{p.title}</div>
        <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
          <span className="truncate">{p.url}</span> <ExternalLink className="h-3 w-3 shrink-0" />
        </a>
        <div className="mt-1 flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              setBusy(true);
              await onUpload(p, f);
              setBusy(false);
              if (fileRef.current) fileRef.current.value = "";
            }}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
            {p.thumbnail_url ? "Replace image" : "Upload image"}
          </button>
          {p.thumbnail_url && (
            <button
              onClick={() => onClearThumb(p)}
              className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" /> Use auto
            </button>
          )}
        </div>
      </div>
      <button disabled={first} onClick={() => onMove(p, -1)} className="rounded border border-border p-1.5 disabled:opacity-30" aria-label="Move up">
        <ArrowUp className="h-4 w-4" />
      </button>
      <button disabled={last} onClick={() => onMove(p, 1)} className="rounded border border-border p-1.5 disabled:opacity-30" aria-label="Move down">
        <ArrowDown className="h-4 w-4" />
      </button>
      <button onClick={() => onDelete(p.id)} className="rounded border border-border p-1.5 text-destructive hover:bg-destructive/10" aria-label="Delete">
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}