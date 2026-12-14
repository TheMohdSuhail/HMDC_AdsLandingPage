"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BarChart3, Copy, ExternalLink, Pencil, Plus, Power, Search, Trash2 } from "lucide-react";
import { useAdmin } from "@/components/navigation/admin-shell";
import { Badge, Button, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, Spinner, Textarea, Toggle } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useApi } from "@/hooks/use-api";
import { can } from "@/lib/auth/roles";
import { api, fieldErrors } from "@/lib/utils/api-client";
import type { CampaignListItem, CampaignWarning } from "@/services/campaigns";
import type { NumberListItem } from "@/services/numbers";
import type { FallbackPolicy } from "@/types";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://go.herbalmaza.com").replace(/\/$/, "");
const campaignUrl = (slug: string) => `${APP_URL}/?campaign=${encodeURIComponent(slug)}`;

type Form = {
  name: string;
  slug: string;
  assignedNumberId: string;
  heading: string;
  description: string;
  ctaText: string;
  whatsappMessage: string;
  doctorImageUrl: string;
  logoUrl: string;
  heroImageUrl: string;
  backgroundColor: string;
  headingColor: string;
  ctaColor: string;
  metaPixelId: string;
  googleAnalyticsId: string;
  isActive: boolean;
  fallbackPolicy: FallbackPolicy;
  fallbackNumberId: string;
};

const EMPTY: Form = {
  name: "",
  slug: "",
  assignedNumberId: "",
  heading: "",
  description: "",
  ctaText: "",
  whatsappMessage: "",
  doctorImageUrl: "",
  logoUrl: "",
  heroImageUrl: "",
  backgroundColor: "",
  headingColor: "",
  ctaColor: "",
  metaPixelId: "",
  googleAnalyticsId: "",
  isActive: true,
  fallbackPolicy: "inherit",
  fallbackNumberId: "",
};

const POLICY_LABELS: Record<FallbackPolicy, string> = {
  inherit: "Use global setting",
  default_number: "Default number",
  specific_number: "A specific number",
  none: "Show unavailable page",
};

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export default function CampaignsPage() {
  const admin = useAdmin();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<CampaignListItem[]>("/api/admin/campaigns");
  const numbers = useApi<NumberListItem[]>("/api/admin/numbers");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [numberFilter, setNumberFilter] = useState("");
  const [editing, setEditing] = useState<CampaignListItem | "new" | null>(null);
  const [deleting, setDeleting] = useState<CampaignListItem | null>(null);
  const canEdit = can(admin.role, "manage_campaigns");

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter(
      (c) =>
        (status === "all" || (status === "active" ? c.isActive : !c.isActive)) &&
        (!numberFilter || (numberFilter === "none" ? !c.assignedNumberId : c.assignedNumberId === numberFilter)) &&
        (!s || c.name.toLowerCase().includes(s) || c.slug.includes(s)),
    );
  }, [data, q, status, numberFilter]);

  async function toggle(c: CampaignListItem) {
    try {
      await api(`/api/admin/campaigns/${c.id}`, { method: "PATCH", json: { isActive: !c.isActive } });
      toast("success", `${c.name} ${c.isActive ? "deactivated" : "activated"}.`);
      reload();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  async function copy(slug: string) {
    try {
      await navigator.clipboard.writeText(campaignUrl(slug));
      toast("success", "Campaign URL copied.");
    } catch {
      toast("error", "Could not copy. Select and copy the URL manually.");
    }
  }

  return (
    <>
      <PageHeader
        title="Campaigns"
        description="One landing page, many campaigns. Change a campaign's number any time — the same URL uses the new number immediately."
        actions={
          canEdit && (
            <Button onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" /> New campaign
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-col gap-2 md:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
          <Input aria-label="Search campaigns" placeholder="Search name or slug" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="md:w-40">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
        <Select aria-label="Filter by assigned number" value={numberFilter} onChange={(e) => setNumberFilter(e.target.value)} className="md:w-56">
          <option value="">All numbers</option>
          <option value="none">No number assigned</option>
          {numbers.data?.map((n) => (
            <option key={n.id} value={n.id}>
              {n.label}
            </option>
          ))}
        </Select>
      </div>

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && data.length === 0 && (
        <EmptyState title="No campaigns yet" text="Create a campaign for each ad, then put its URL in Meta Ads Manager." action={canEdit && <Button onClick={() => setEditing("new")}>New campaign</Button>} />
      )}
      {data && data.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[1050px] text-sm">
            <thead className="bg-cream text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Campaign</th>
                <th className="px-3 py-3">Campaign URL</th>
                <th className="px-3 py-3">Assigned number</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Visits</th>
                <th className="px-3 py-3 text-right">Clicks</th>
                <th className="px-3 py-3 text-right">CTA rate</th>
                <th className="px-3 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className="border-t border-line align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium">{c.name}</p>
                    <p className="font-mono text-xs text-muted">{c.slug}</p>
                  </td>
                  <td className="px-3 py-3">
                    <code className="block max-w-[15rem] truncate text-xs text-muted" title={campaignUrl(c.slug)}>
                      {campaignUrl(c.slug)}
                    </code>
                  </td>
                  <td className="px-3 py-3">
                    {c.assignedNumber ? (
                      <>
                        <p>{c.assignedNumber.label}</p>
                        <p className="font-mono text-xs text-muted">
                          +{c.assignedNumber.phoneNumber} {!c.assignedNumber.isActive && <Badge tone="red">Inactive</Badge>}
                        </p>
                      </>
                    ) : (
                      <Badge tone="gold">Not assigned</Badge>
                    )}
                  </td>
                  <td className="px-3 py-3">{c.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{c.totalVisits}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{c.totalClicks}</td>
                  <td className="px-3 py-3 text-right tabular-nums">{c.conversionRate}%</td>
                  <td className="px-3 py-3 text-xs text-muted">{c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-IN") : "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => copy(c.slug)} title="Copy URL" aria-label={`Copy URL for ${c.name}`}>
                        <Copy className="h-4 w-4" />
                      </Button>
                      <a
                        href={`/?campaign=${encodeURIComponent(c.slug)}`}
                        target="_blank"
                        rel="noopener"
                        title="Preview"
                        aria-label={`Preview ${c.name}`}
                        className="rounded-lg px-2.5 py-1.5 text-muted hover:bg-cream hover:text-forest"
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                      <Link href={`/admin/analytics?campaignId=${c.id}`} title="View analytics" aria-label={`Analytics for ${c.name}`} className="rounded-lg px-2.5 py-1.5 text-muted hover:bg-cream hover:text-forest">
                        <BarChart3 className="h-4 w-4" />
                      </Link>
                      {canEdit && (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => setEditing(c)} title="Edit" aria-label={`Edit ${c.name}`}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => toggle(c)} title={c.isActive ? "Deactivate" : "Activate"} aria-label={c.isActive ? `Deactivate ${c.name}` : `Activate ${c.name}`}>
                            <Power className={c.isActive ? "h-4 w-4 text-emerald-700" : "h-4 w-4 text-red-700"} />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => setDeleting(c)} title="Delete" aria-label={`Delete ${c.name}`}>
                            <Trash2 className="h-4 w-4 text-red-700" />
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-muted">
                    No campaigns match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <CampaignForm
          initial={editing === "new" ? null : editing}
          numbers={numbers.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={(w) => {
            setEditing(null);
            for (const x of w) toast("warning", x.message);
            reload();
          }}
        />
      )}
      {deleting && (
        <Modal
          open
          onClose={() => setDeleting(null)}
          title={`Delete ${deleting.name}?`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setDeleting(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  try {
                    await api(`/api/admin/campaigns/${deleting.id}`, { method: "DELETE" });
                    toast("success", "Campaign deleted.");
                    setDeleting(null);
                    reload();
                  } catch (e) {
                    toast("error", (e as Error).message);
                  }
                }}
              >
                Delete
              </Button>
            </>
          }
        >
          <p className="text-sm">
            Visitors who open <code className="text-xs">{campaignUrl(deleting.slug)}</code> will be treated as an unknown campaign and sent to the default number. If ads still use this URL, consider deactivating instead.
          </p>
        </Modal>
      )}
    </>
  );
}

function CampaignForm({
  initial,
  numbers,
  onClose,
  onSaved,
}: {
  initial: CampaignListItem | null;
  numbers: NumberListItem[];
  onClose: () => void;
  onSaved: (w: CampaignWarning[]) => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<Form>(
    initial
      ? {
          name: initial.name,
          slug: initial.slug,
          assignedNumberId: initial.assignedNumberId ?? "",
          heading: initial.heading,
          description: initial.description,
          ctaText: initial.ctaText,
          whatsappMessage: initial.whatsappMessage,
          doctorImageUrl: initial.doctorImageUrl,
          logoUrl: initial.logoUrl,
          heroImageUrl: initial.heroImageUrl,
          backgroundColor: initial.themeConfiguration.backgroundColor ?? "",
          headingColor: initial.themeConfiguration.headingColor ?? "",
          ctaColor: initial.themeConfiguration.ctaColor ?? "",
          metaPixelId: initial.metaPixelId,
          googleAnalyticsId: initial.googleAnalyticsId,
          isActive: initial.isActive,
          fallbackPolicy: initial.fallbackPolicy,
          fallbackNumberId: initial.fallbackNumberId ?? "",
        }
      : EMPTY,
  );
  const [slugTouched, setSlugTouched] = useState(!!initial);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setBusy(true);
    setErrs({});
    const { backgroundColor, headingColor, ctaColor, ...rest } = form;
    const payload = {
      ...rest,
      assignedNumberId: form.assignedNumberId || null,
      fallbackNumberId: form.fallbackPolicy === "specific_number" ? form.fallbackNumberId || null : null,
      themeConfiguration: { backgroundColor, headingColor, ctaColor },
    };
    try {
      const r = initial
        ? await api<{ warnings: CampaignWarning[] }>(`/api/admin/campaigns/${initial.id}`, { method: "PATCH", json: payload })
        : await api<{ warnings: CampaignWarning[] }>("/api/admin/campaigns", { method: "POST", json: payload });
      toast("success", initial ? "Campaign saved. The live URL uses these settings now." : "Campaign created.");
      onSaved(r.warnings ?? []);
    } catch (e) {
      setErrs(fieldErrors(e));
      toast("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const active = numbers.filter((n) => n.isActive);

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={initial ? `Edit ${initial.name}` : "New campaign"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy}>
            Save campaign
          </Button>
        </>
      }
    >
      <div className="space-y-6">
        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Campaign name" htmlFor="c-name" error={errs.name}>
            <Input
              id="c-name"
              value={form.name}
              onChange={(e) => {
                set("name", e.target.value);
                if (!slugTouched) set("slug", slugify(e.target.value));
              }}
            />
          </Field>
          <Field label="Unique slug" htmlFor="c-slug" error={errs.slug} hint={form.slug ? campaignUrl(form.slug) : "lowercase letters, numbers, - and _"}>
            <Input
              id="c-slug"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                set("slug", e.target.value.toLowerCase());
              }}
            />
          </Field>
          <Field label="Assigned WhatsApp number" htmlFor="c-num" error={errs.assignedNumberId}>
            <Select id="c-num" value={form.assignedNumberId} onChange={(e) => set("assignedNumberId", e.target.value)}>
              <option value="">— Not assigned —</option>
              {numbers.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label} (+{n.phoneNumber}){n.isActive ? "" : " — inactive"}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end">
            <Toggle checked={form.isActive} onChange={(v) => set("isActive", v)} label={form.isActive ? "Campaign active" : "Campaign inactive"} />
          </div>
          <Field label="Fallback policy" htmlFor="c-fb" error={errs.fallbackPolicy} hint="Used if the campaign is inactive or its number is disabled/deleted.">
            <Select id="c-fb" value={form.fallbackPolicy} onChange={(e) => set("fallbackPolicy", e.target.value as FallbackPolicy)}>
              {Object.entries(POLICY_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </Select>
          </Field>
          {form.fallbackPolicy === "specific_number" && (
            <Field label="Fallback number" htmlFor="c-fbn" error={errs.fallbackNumberId}>
              <Select id="c-fbn" value={form.fallbackNumberId} onChange={(e) => set("fallbackNumberId", e.target.value)}>
                <option value="">— Choose —</option>
                {active.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label} (+{n.phoneNumber})
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </section>

        <section className="space-y-4 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-forest">Landing page content</h3>
          <p className="-mt-2 text-xs text-muted">Leave blank to use the global Landing Page Settings.</p>
          <Field label="Heading" htmlFor="c-h" error={errs.heading}>
            <Input id="c-h" value={form.heading} maxLength={150} onChange={(e) => set("heading", e.target.value)} />
          </Field>
          <Field label="Description" htmlFor="c-d" error={errs.description}>
            <Textarea id="c-d" value={form.description} maxLength={600} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="CTA button text" htmlFor="c-cta" error={errs.ctaText}>
              <Input id="c-cta" value={form.ctaText} maxLength={40} onChange={(e) => set("ctaText", e.target.value)} />
            </Field>
            <Field label="Pre-filled WhatsApp message" htmlFor="c-msg" error={errs.whatsappMessage}>
              <Input id="c-msg" value={form.whatsappMessage} maxLength={1000} onChange={(e) => set("whatsappMessage", e.target.value)} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {(
              [
                ["backgroundColor", "Background colour"],
                ["headingColor", "Heading colour"],
                ["ctaColor", "CTA colour"],
              ] as const
            ).map(([k, l]) => (
              <Field key={k} label={l} htmlFor={`c-${k}`} error={errs[`themeConfiguration.${k}`]} hint="Hex, e.g. #245B45">
                <div className="flex gap-2">
                  <input type="color" aria-label={`${l} picker`} value={form[k] || "#ffffff"} onChange={(e) => set(k, e.target.value)} className="h-9 w-10 rounded border border-line" />
                  <Input id={`c-${k}`} value={form[k]} placeholder="inherit" onChange={(e) => set(k, e.target.value)} />
                </div>
              </Field>
            ))}
          </div>
        </section>

        <section className="grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
          <h3 className="text-sm font-semibold text-forest sm:col-span-2">Tracking overrides (optional)</h3>
          <Field label="Meta Pixel ID" htmlFor="c-px" error={errs.metaPixelId} hint="Overrides the global pixel for this campaign.">
            <Input id="c-px" inputMode="numeric" value={form.metaPixelId} onChange={(e) => set("metaPixelId", e.target.value)} />
          </Field>
          <Field label="GA4 Measurement ID" htmlFor="c-ga" error={errs.googleAnalyticsId} hint="e.g. G-XXXXXXXXXX">
            <Input id="c-ga" value={form.googleAnalyticsId} onChange={(e) => set("googleAnalyticsId", e.target.value.toUpperCase())} />
          </Field>
        </section>
      </div>
    </Modal>
  );
}
