"use client";

import { Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useAdmin } from "@/components/navigation/admin-shell";
import { Button, Card, ErrorState, Field, Input, PageHeader, Select, Spinner, Textarea } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useApi } from "@/hooks/use-api";
import { can } from "@/lib/auth/roles";
import { api, fieldErrors } from "@/lib/utils/api-client";
import type { NumberListItem } from "@/services/numbers";
import type { Settings, SiteConfiguration } from "@/types";

export default function LandingSettingsPage() {
  const admin = useAdmin();
  const toast = useToast();
  const { data, error, loading, reload, setData } = useApi<Settings>("/api/admin/settings");
  const numbers = useApi<NumberListItem[]>("/api/admin/numbers");
  const [site, setSite] = useState<SiteConfiguration | null>(null);
  const [defaultNumberId, setDefaultNumberId] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const readOnly = !can(admin.role, "manage_settings");

  useEffect(() => {
    if (!data) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- seed the editable form from loaded settings
    setSite(data.siteConfiguration);
    setDefaultNumberId(data.defaultNumberId ?? "");
  }, [data]);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !site) return <Spinner />;

  const set = <K extends keyof SiteConfiguration>(k: K, v: SiteConfiguration[K]) => setSite((s) => (s ? { ...s, [k]: v } : s));

  async function save() {
    if (!site) return;
    setBusy(true);
    setErrs({});
    try {
      const updated = await api<Settings>("/api/admin/settings", {
        method: "PATCH",
        json: { defaultNumberId: defaultNumberId || null, siteConfiguration: site },
      });
      setData(updated);
      toast("success", "Landing page settings saved. Changes are live.");
    } catch (e) {
      const fe = fieldErrors(e);
      setErrs(Object.fromEntries(Object.entries(fe).map(([k, v]) => [k.replace(/^siteConfiguration\./, ""), v])));
      toast("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Landing Page Settings"
        description="Global content and branding. Campaign settings override these only where a campaign sets its own value."
        actions={
          !readOnly && (
            <Button onClick={save} loading={busy}>
              Save changes
            </Button>
          )
        }
      />
      <fieldset disabled={readOnly} className="space-y-6">
        <Card className="space-y-4">
          <h2 className="font-semibold text-forest">Routing</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Default WhatsApp number" htmlFor="s-def" hint="Used when there is no campaign parameter or the slug is unknown.">
              <Select id="s-def" value={defaultNumberId} onChange={(e) => setDefaultNumberId(e.target.value)}>
                <option value="">— None (visitors see the unavailable page) —</option>
                {numbers.data
                  ?.filter((n) => n.isActive || n.id === defaultNumberId)
                  .map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label} (+{n.phoneNumber}){n.isActive ? "" : " — inactive"}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Default campaign fallback behaviour" htmlFor="s-fb" hint="For campaigns set to “Use global setting”.">
              <Select id="s-fb" value={site.defaultCampaignFallback} onChange={(e) => set("defaultCampaignFallback", e.target.value as SiteConfiguration["defaultCampaignFallback"])}>
                <option value="default_number">Send to the default number</option>
                <option value="none">Show the unavailable / inactive page</option>
              </Select>
            </Field>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-semibold text-forest">Brand</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Doctor name" htmlFor="s-dn" error={errs.doctorName}>
              <Input id="s-dn" value={site.doctorName} onChange={(e) => set("doctorName", e.target.value)} />
            </Field>
            <Field label="Brand name" htmlFor="s-bn" error={errs.brandName}>
              <Input id="s-bn" value={site.brandName} onChange={(e) => set("brandName", e.target.value)} />
            </Field>
          </div>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-semibold text-forest">Default content</h2>
          <Field label="Default heading" htmlFor="s-h" error={errs.defaultHeading}>
            <Input id="s-h" value={site.defaultHeading} onChange={(e) => set("defaultHeading", e.target.value)} />
          </Field>
          <Field label="Default description" htmlFor="s-d" error={errs.defaultDescription}>
            <Textarea id="s-d" value={site.defaultDescription} onChange={(e) => set("defaultDescription", e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Default CTA text" htmlFor="s-cta" error={errs.defaultCtaText}>
              <Input id="s-cta" value={site.defaultCtaText} onChange={(e) => set("defaultCtaText", e.target.value)} />
            </Field>
            <Field label="Supporting text under the button" htmlFor="s-sup" error={errs.supportingText}>
              <Input id="s-sup" value={site.supportingText} onChange={(e) => set("supportingText", e.target.value)} />
            </Field>
          </div>
          <Field label="Global WhatsApp message" htmlFor="s-msg" error={errs.defaultWhatsappMessage} hint="Pre-filled text when neither the campaign nor the number has one.">
            <Textarea id="s-msg" value={site.defaultWhatsappMessage} onChange={(e) => set("defaultWhatsappMessage", e.target.value)} />
          </Field>
        </Card>

        <Card className="space-y-4">
          <h2 className="font-semibold text-forest">Theme colours</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {(
              [
                ["background", "Page background"],
                ["heading", "Heading"],
                ["cta", "WhatsApp button"],
                ["primary", "Primary green"],
                ["dark", "Deep forest (footer)"],
                ["accent", "Gold accent"],
              ] as const
            ).map(([k, l]) => (
              <Field key={k} label={l} htmlFor={`t-${k}`} error={errs[`theme.${k}`]}>
                <div className="flex gap-2">
                  <input type="color" aria-label={`${l} picker`} value={site.theme[k]} onChange={(e) => set("theme", { ...site.theme, [k]: e.target.value })} className="h-9 w-10 rounded border border-line" />
                  <Input id={`t-${k}`} value={site.theme[k]} onChange={(e) => set("theme", { ...site.theme, [k]: e.target.value })} />
                </div>
              </Field>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-forest">Trust section (optional)</h2>
            <Button size="sm" variant="secondary" onClick={() => set("trustItems", [...site.trustItems, { title: "", text: "" }])} disabled={site.trustItems.length >= 8}>
              <Plus className="h-3.5 w-3.5" /> Add item
            </Button>
          </div>
          <p className="text-xs text-muted">Only factual information — no invented certifications, testimonials or medical claims.</p>
          {site.trustItems.length === 0 && <p className="text-sm text-muted">No trust items. The section is hidden.</p>}
          {site.trustItems.map((t, i) => (
            <div key={i} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-[1fr_2fr_auto]">
              <Input aria-label="Title" placeholder="Title" value={t.title} onChange={(e) => set("trustItems", site.trustItems.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
              <Input aria-label="Text" placeholder="Text" value={t.text} onChange={(e) => set("trustItems", site.trustItems.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
              <Button size="sm" variant="ghost" aria-label="Remove item" onClick={() => set("trustItems", site.trustItems.filter((_, j) => j !== i))}>
                <Trash2 className="h-4 w-4 text-red-700" />
              </Button>
            </div>
          ))}
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-forest">Header navigation (optional)</h2>
            <Button size="sm" variant="secondary" onClick={() => set("navLinks", [...site.navLinks, { label: "", href: "https://" }])} disabled={site.navLinks.length >= 6}>
              <Plus className="h-3.5 w-3.5" /> Add link
            </Button>
          </div>
          {site.navLinks.map((l, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
              <Input aria-label="Link label" placeholder="Label" value={l.label} onChange={(e) => set("navLinks", site.navLinks.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
              <Input aria-label="Link URL" placeholder="https://…" value={l.href} onChange={(e) => set("navLinks", site.navLinks.map((x, j) => (j === i ? { ...x, href: e.target.value } : x)))} />
              <Button size="sm" variant="ghost" aria-label="Remove link" onClick={() => set("navLinks", site.navLinks.filter((_, j) => j !== i))}>
                <Trash2 className="h-4 w-4 text-red-700" />
              </Button>
            </div>
          ))}
        </Card>

        <Card className="space-y-4">
          <h2 className="font-semibold text-forest">Footer &amp; legal</h2>
          <Field label="Footer text" htmlFor="f-t" error={errs["footer.text"]}>
            <Textarea id="f-t" value={site.footer.text} onChange={(e) => set("footer", { ...site.footer, text: e.target.value })} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Contact email" htmlFor="f-e" error={errs["footer.contactEmail"]}>
              <Input id="f-e" type="email" value={site.footer.contactEmail} onChange={(e) => set("footer", { ...site.footer, contactEmail: e.target.value })} />
            </Field>
            <Field label="Contact phone (display only)" htmlFor="f-p" hint="Shown as text in the footer; not used for WhatsApp routing.">
              <Input id="f-p" value={site.footer.contactPhoneDisplay} onChange={(e) => set("footer", { ...site.footer, contactPhoneDisplay: e.target.value })} />
            </Field>
            <Field label="Address" htmlFor="f-a">
              <Textarea id="f-a" rows={2} value={site.footer.address} onChange={(e) => set("footer", { ...site.footer, address: e.target.value })} />
            </Field>
            <Field label="Copyright line" htmlFor="f-c">
              <Input id="f-c" value={site.footer.copyright} onChange={(e) => set("footer", { ...site.footer, copyright: e.target.value })} />
            </Field>
            <Field label="Privacy Policy URL" htmlFor="f-pp" error={errs.privacyPolicyUrl} hint="Leave blank to use the text below at /privacy.">
              <Input id="f-pp" value={site.privacyPolicyUrl} placeholder="https://herbalmaza.com/privacy-policy" onChange={(e) => set("privacyPolicyUrl", e.target.value)} />
            </Field>
            <Field label="Terms URL" htmlFor="f-tu" error={errs.termsUrl} hint="Leave blank to use the text below at /terms.">
              <Input id="f-tu" value={site.termsUrl} onChange={(e) => set("termsUrl", e.target.value)} />
            </Field>
          </div>
          <Field label="Privacy Policy text" htmlFor="f-ppt" hint="Have this reviewed before publishing.">
            <Textarea id="f-ppt" rows={6} value={site.privacyPolicyText} onChange={(e) => set("privacyPolicyText", e.target.value)} />
          </Field>
          <Field label="Terms & Conditions text" htmlFor="f-tt">
            <Textarea id="f-tt" rows={6} value={site.termsText} onChange={(e) => set("termsText", e.target.value)} />
          </Field>
        </Card>
      </fieldset>
      {!readOnly && (
        <div className="sticky bottom-3 mt-6 flex justify-end">
          <Button onClick={save} loading={busy} className="shadow-lg">
            Save changes
          </Button>
        </div>
      )}
    </>
  );
}
