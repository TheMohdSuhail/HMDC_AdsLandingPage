"use client";

import { useEffect, useState } from "react";
import { useAdmin } from "@/components/navigation/admin-shell";
import { Button, Card, ErrorState, Field, Input, PageHeader, Select, Spinner, Textarea, Toggle } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useApi } from "@/hooks/use-api";
import { can } from "@/lib/auth/roles";
import { api, fieldErrors } from "@/lib/utils/api-client";
import type { Settings } from "@/types";

type Form = Pick<Settings, "pixelEnabled" | "globalMetaPixelId" | "analyticsEnabled" | "globalGoogleAnalyticsId" | "consentConfiguration">;

export default function TrackingSettingsPage() {
  const admin = useAdmin();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<Settings>("/api/admin/settings");
  const [form, setForm] = useState<Form | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const readOnly = !can(admin.role, "manage_settings");

  useEffect(() => {
    if (!data) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- seed the form from loaded settings
    setForm({
      pixelEnabled: data.pixelEnabled,
      globalMetaPixelId: data.globalMetaPixelId,
      analyticsEnabled: data.analyticsEnabled,
      globalGoogleAnalyticsId: data.globalGoogleAnalyticsId,
      consentConfiguration: data.consentConfiguration,
    });
  }, [data]);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (loading || !form) return <Spinner />;

  async function save() {
    if (!form) return;
    if (form.pixelEnabled && !form.globalMetaPixelId) return toast("error", "Enter the Meta Pixel ID or turn the pixel off.");
    if (form.analyticsEnabled && !form.globalGoogleAnalyticsId) return toast("error", "Enter the GA4 Measurement ID or turn Google Analytics off.");
    setBusy(true);
    setErrs({});
    try {
      await api("/api/admin/settings", { method: "PATCH", json: form });
      toast("success", "Tracking settings saved.");
    } catch (e) {
      setErrs(fieldErrors(e));
      toast("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Tracking Settings" description="Meta Pixel, Google Analytics 4 and cookie consent." actions={!readOnly && <Button onClick={save} loading={busy}>Save changes</Button>} />
      <fieldset disabled={readOnly} className="space-y-6">
        <Card className="space-y-4">
          <h2 className="font-semibold text-forest">Meta Pixel</h2>
          <Toggle checked={form.pixelEnabled} onChange={(v) => setForm({ ...form, pixelEnabled: v })} label={form.pixelEnabled ? "Pixel enabled" : "Pixel disabled"} />
          <Field label="Global Meta Pixel ID" htmlFor="px" error={errs.globalMetaPixelId} hint="Campaign-specific Pixel IDs override this. Events: PageView, ViewContent, Contact (on WhatsApp click).">
            <Input id="px" inputMode="numeric" value={form.globalMetaPixelId} onChange={(e) => setForm({ ...form, globalMetaPixelId: e.target.value.trim() })} />
          </Field>
          <p className="text-xs text-muted">No phone numbers, names or WhatsApp message text are ever sent to Meta.</p>
        </Card>
        <Card className="space-y-4">
          <h2 className="font-semibold text-forest">Google Analytics 4 (optional)</h2>
          <Toggle checked={form.analyticsEnabled} onChange={(v) => setForm({ ...form, analyticsEnabled: v })} label={form.analyticsEnabled ? "GA4 enabled" : "GA4 disabled"} />
          <Field label="GA4 Measurement ID" htmlFor="ga" error={errs.globalGoogleAnalyticsId} hint="e.g. G-XXXXXXXXXX. Tracks page views and the whatsapp_cta_click event.">
            <Input id="ga" value={form.globalGoogleAnalyticsId} onChange={(e) => setForm({ ...form, globalGoogleAnalyticsId: e.target.value.trim().toUpperCase() })} />
          </Field>
        </Card>
        <Card className="space-y-4">
          <h2 className="font-semibold text-forest">Consent</h2>
          <Field label="Consent mode" htmlFor="cm" hint="With the banner, Pixel and GA load only after the visitor taps Accept.">
            <Select id="cm" value={form.consentConfiguration.mode} onChange={(e) => setForm({ ...form, consentConfiguration: { ...form.consentConfiguration, mode: e.target.value as "none" | "banner" } })}>
              <option value="banner">Show consent banner (recommended)</option>
              <option value="none">Load tracking immediately</option>
            </Select>
          </Field>
          <Field label="Banner text" htmlFor="bt" error={errs["consentConfiguration.bannerText"]}>
            <Textarea id="bt" value={form.consentConfiguration.bannerText} onChange={(e) => setForm({ ...form, consentConfiguration: { ...form.consentConfiguration, bannerText: e.target.value } })} />
          </Field>
          <p className="text-xs text-muted">
            Anonymous first-party visit and click counting (used for this dashboard) always runs; it stores a random 24-hour visitor id and no personal data. Mention it in your Privacy Policy.
          </p>
        </Card>
      </fieldset>
    </>
  );
}
