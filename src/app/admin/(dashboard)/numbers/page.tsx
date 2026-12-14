"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Pencil, Plus, Power, Search, Star, Trash2, ListTree } from "lucide-react";
import { useAdmin } from "@/components/navigation/admin-shell";
import { Badge, Button, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, Spinner, Textarea, Toggle } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useApi } from "@/hooks/use-api";
import { can } from "@/lib/auth/roles";
import { api, ApiError, fieldErrors } from "@/lib/utils/api-client";
import type { NumberListItem, MutationWarning, AssignedCampaignRef } from "@/services/numbers";

type Form = { label: string; phoneNumber: string; countryCode: string; description: string; defaultMessage: string; internalNotes: string; isActive: boolean };
const EMPTY: Form = { label: "", phoneNumber: "", countryCode: "IN", description: "", defaultMessage: "", internalNotes: "", isActive: true };

function fmt(digits: string) {
  return digits.startsWith("91") && digits.length === 12 ? `+91 ${digits.slice(2, 7)} ${digits.slice(7)}` : `+${digits}`;
}

export default function NumbersPage() {
  const admin = useAdmin();
  const toast = useToast();
  const { data, error, loading, reload } = useApi<NumberListItem[]>("/api/admin/numbers");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "inactive">("all");
  const [editing, setEditing] = useState<NumberListItem | "new" | null>(null);
  const [viewing, setViewing] = useState<NumberListItem | null>(null);
  const [deleting, setDeleting] = useState<NumberListItem | null>(null);
  const canEdit = can(admin.role, "manage_numbers");
  const canDelete = can(admin.role, "delete_numbers");
  const canSettings = can(admin.role, "manage_settings");

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (data ?? []).filter(
      (n) =>
        (status === "all" || (status === "active" ? n.isActive : !n.isActive)) &&
        (!s || n.label.toLowerCase().includes(s) || n.phoneNumber.includes(s.replace(/\D/g, "") || "§") || n.description.toLowerCase().includes(s)),
    );
  }, [data, q, status]);

  function showWarnings(w: MutationWarning[] | undefined) {
    for (const x of w ?? []) toast("warning", x.message);
  }

  async function toggleActive(n: NumberListItem) {
    try {
      const r = await api<{ warnings: MutationWarning[] }>(`/api/admin/numbers/${n.id}`, { method: "PATCH", json: { isActive: !n.isActive } });
      toast("success", `${n.label} ${n.isActive ? "deactivated" : "activated"}.`);
      showWarnings(r.warnings);
      reload();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  async function makeDefault(n: NumberListItem) {
    try {
      await api("/api/admin/settings", { method: "PATCH", json: { defaultNumberId: n.id } });
      toast("success", `${n.label} is now the default number.`);
      reload();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  return (
    <>
      <PageHeader
        title="WhatsApp Numbers"
        description="Add, edit and activate numbers. Changes apply to the very next visitor — no redeploy needed."
        actions={
          canEdit && (
            <Button onClick={() => setEditing("new")}>
              <Plus className="h-4 w-4" /> Add number
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
          <Input aria-label="Search numbers" placeholder="Search label, number or description" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9" />
        </div>
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="sm:w-44">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </div>

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && data.length === 0 && (
        <EmptyState title="No WhatsApp numbers yet" text="Add your first number, then set it as the default." action={canEdit && <Button onClick={() => setEditing("new")}>Add number</Button>} />
      )}
      {data && data.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-cream text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Label</th>
                <th className="px-3 py-3">Phone number</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Assigned campaigns</th>
                <th className="px-3 py-3 text-right">Total visits</th>
                <th className="px-3 py-3 text-right">Total clicks</th>
                <th className="px-3 py-3">Created</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((n) => (
                <tr key={n.id} className="border-t border-line align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-ink">
                      {n.label} {n.isDefault && <Badge tone="gold">Default</Badge>}
                    </p>
                    {n.description && <p className="mt-0.5 max-w-xs truncate text-xs text-muted">{n.description}</p>}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs">{fmt(n.phoneNumber)}</td>
                  <td className="px-3 py-3">{n.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</td>
                  <td className="px-3 py-3">
                    <button type="button" className="text-primary hover:underline" onClick={() => setViewing(n)}>
                      {n.assignedCampaigns.length} campaign{n.assignedCampaigns.length === 1 ? "" : "s"}
                    </button>
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums">{n.totalVisits}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    <Link className="hover:underline" href={`/admin/analytics?numberId=${n.id}`}>
                      {n.totalClicks}
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-xs text-muted">{n.createdAt ? new Date(n.createdAt).toLocaleDateString("en-IN") : "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setViewing(n)} aria-label={`View campaigns for ${n.label}`} title="Assigned campaigns">
                        <ListTree className="h-4 w-4" />
                      </Button>
                      {canEdit && (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => setEditing(n)} aria-label={`Edit ${n.label}`} title="Edit">
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => toggleActive(n)} aria-label={n.isActive ? `Deactivate ${n.label}` : `Activate ${n.label}`} title={n.isActive ? "Deactivate" : "Activate"}>
                            <Power className={n.isActive ? "h-4 w-4 text-emerald-700" : "h-4 w-4 text-red-700"} />
                          </Button>
                        </>
                      )}
                      {canSettings && !n.isDefault && n.isActive && (
                        <Button size="sm" variant="ghost" onClick={() => makeDefault(n)} aria-label={`Make ${n.label} the default`} title="Set as default">
                          <Star className="h-4 w-4" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button size="sm" variant="ghost" onClick={() => setDeleting(n)} aria-label={`Delete ${n.label}`} title="Delete">
                          <Trash2 className="h-4 w-4 text-red-700" />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-muted">
                    No numbers match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <NumberForm
          initial={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(w) => {
            setEditing(null);
            showWarnings(w);
            reload();
          }}
        />
      )}
      {viewing && <AssignedModal number={viewing} onClose={() => setViewing(null)} />}
      {deleting && (
        <DeleteNumber
          number={deleting}
          others={(data ?? []).filter((n) => n.id !== deleting.id && n.isActive)}
          onClose={() => setDeleting(null)}
          onDeleted={() => {
            setDeleting(null);
            reload();
          }}
        />
      )}
    </>
  );
}

function NumberForm({ initial, onClose, onSaved }: { initial: NumberListItem | null; onClose: () => void; onSaved: (w?: MutationWarning[]) => void }) {
  const toast = useToast();
  const [form, setForm] = useState<Form>(
    initial
      ? { label: initial.label, phoneNumber: `+${initial.phoneNumber}`, countryCode: initial.countryCode, description: initial.description, defaultMessage: initial.defaultMessage, internalNotes: initial.internalNotes, isActive: initial.isActive }
      : EMPTY,
  );
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));

  async function save() {
    setBusy(true);
    setErrs({});
    try {
      if (initial) {
        const r = await api<{ warnings: MutationWarning[] }>(`/api/admin/numbers/${initial.id}`, { method: "PATCH", json: form });
        toast("success", "Number updated.");
        onSaved(r.warnings);
      } else {
        await api("/api/admin/numbers", { method: "POST", json: form });
        toast("success", "Number added.");
        onSaved();
      }
    } catch (e) {
      setErrs(fieldErrors(e));
      toast("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={initial ? `Edit ${initial.label}` : "Add WhatsApp number"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} loading={busy}>
            Save
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Number label" htmlFor="n-label" error={errs.label} hint="Internal name, e.g. “Sales – Aamir”">
            <Input id="n-label" value={form.label} onChange={(e) => set("label", e.target.value)} maxLength={80} />
          </Field>
        </div>
        <Field label="International phone number" htmlFor="n-phone" error={errs.phoneNumber} hint="Include country code, e.g. +91 98765 43210">
          <Input id="n-phone" inputMode="tel" value={form.phoneNumber} onChange={(e) => set("phoneNumber", e.target.value)} />
        </Field>
        <Field label="Country code" htmlFor="n-cc" error={errs.countryCode} hint="2 letters, e.g. IN, AE">
          <Input id="n-cc" value={form.countryCode} maxLength={2} onChange={(e) => set("countryCode", e.target.value.toUpperCase())} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Description" htmlFor="n-desc" error={errs.description}>
            <Input id="n-desc" value={form.description} onChange={(e) => set("description", e.target.value)} maxLength={500} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Default WhatsApp message" htmlFor="n-msg" error={errs.defaultMessage} hint="Used when the campaign has no message of its own.">
            <Textarea id="n-msg" value={form.defaultMessage} onChange={(e) => set("defaultMessage", e.target.value)} maxLength={1000} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Internal notes" htmlFor="n-notes" error={errs.internalNotes} hint="Visible to admins only. Never shown publicly.">
            <Textarea id="n-notes" value={form.internalNotes} onChange={(e) => set("internalNotes", e.target.value)} maxLength={2000} />
          </Field>
        </div>
        <Toggle checked={form.isActive} onChange={(v) => set("isActive", v)} label={form.isActive ? "Active" : "Inactive"} />
      </div>
    </Modal>
  );
}

function AssignedModal({ number, onClose }: { number: NumberListItem; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={`Campaigns using ${number.label}`}>
      {number.assignedCampaigns.length === 0 ? (
        <p className="text-sm text-muted">No campaigns are assigned to this number.</p>
      ) : (
        <ul className="divide-y divide-line">
          {number.assignedCampaigns.map((c) => (
            <li key={c.id} className="flex items-center justify-between py-2 text-sm">
              <span>
                <span className="font-medium">{c.name}</span> <span className="text-muted">/?campaign={c.slug}</span>
              </span>
              {c.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}

function DeleteNumber({ number, others, onClose, onDeleted }: { number: NumberListItem; others: NumberListItem[]; onClose: () => void; onDeleted: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [affected, setAffected] = useState<AssignedCampaignRef[] | null>(null);
  const [mode, setMode] = useState<"reassign" | "unassign">("reassign");
  const [target, setTarget] = useState(others[0]?.id ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const needsChoice = affected !== null || number.assignedCampaigns.length > 0 || number.isDefault;

  async function run() {
    setBusy(true);
    try {
      const qs = new URLSearchParams();
      if (needsChoice) {
        if (mode === "reassign") {
          if (!target) throw new Error("Choose an active replacement number.");
          qs.set("reassignTo", target);
        } else qs.set("force", "true");
      }
      await api(`/api/admin/numbers/${number.id}${qs.size ? `?${qs}` : ""}`, { method: "DELETE" });
      toast("success", `${number.label} deleted.`);
      onDeleted();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        const d = e.details as { affectedCampaigns?: AssignedCampaignRef[] } | undefined;
        setAffected(d?.affectedCampaigns ?? []);
        setMessage(e.message);
        if (e.code === "DEFAULT_NUMBER") setMode("reassign");
      } else toast("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={`Delete ${number.label}?`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" onClick={run} loading={busy}>
            Delete number
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <p>
          This permanently removes <strong>+{number.phoneNumber}</strong>. Past analytics are kept.
        </p>
        {message && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">{message}</p>}
        {needsChoice && (
          <>
            {number.assignedCampaigns.length > 0 && (
              <p>
                Used by: {number.assignedCampaigns.map((c) => c.slug).join(", ")}
                {affected && affected.some((a) => a.relation === "fallback") && " (and as a fallback elsewhere)"}
              </p>
            )}
            {number.isDefault && <p className="font-medium text-amber-900">This is the default number. The replacement becomes the new default.</p>}
            <fieldset className="space-y-2">
              <legend className="sr-only">What should happen to campaigns using this number?</legend>
              <label className="flex items-start gap-2">
                <input type="radio" name="del-mode" checked={mode === "reassign"} onChange={() => setMode("reassign")} className="mt-1" />
                <span>
                  Reassign everything to
                  <Select aria-label="Replacement number" value={target} onChange={(e) => setTarget(e.target.value)} className="mt-1" disabled={mode !== "reassign"}>
                    {others.length === 0 && <option value="">No other active numbers</option>}
                    {others.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label} (+{o.phoneNumber})
                      </option>
                    ))}
                  </Select>
                </span>
              </label>
              {!number.isDefault && (
                <label className="flex items-start gap-2">
                  <input type="radio" name="del-mode" checked={mode === "unassign"} onChange={() => setMode("unassign")} className="mt-1" />
                  <span>Unassign — those campaigns will use their fallback policy (or show the unavailable page).</span>
                </label>
              )}
            </fieldset>
          </>
        )}
      </div>
    </Modal>
  );
}
