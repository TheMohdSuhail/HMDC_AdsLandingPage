"use client";

import { useState } from "react";
import { Copy, UserPlus } from "lucide-react";
import { useAdmin } from "@/components/navigation/admin-shell";
import { Badge, Button, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Select, Spinner } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { useApi } from "@/hooks/use-api";
import { can, ROLE_LABELS } from "@/lib/auth/roles";
import { api, fieldErrors } from "@/lib/utils/api-client";
import { ROLES, type AdminUser, type Role } from "@/types";

export default function AdminUsersPage() {
  const me = useAdmin();
  const toast = useToast();
  const allowed = can(me.role, "manage_admins");
  const { data, error, loading, reload } = useApi<AdminUser[]>(allowed ? "/api/admin/admin-users" : null);
  const [inviting, setInviting] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("admin");
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [link, setLink] = useState<string | null>(null);

  if (!allowed) return <ErrorState message="Only a Super Admin can manage admin users." />;

  async function invite() {
    setBusy(true);
    setErrs({});
    try {
      const r = await api<{ passwordSetupLink: string }>("/api/admin/admin-users", { method: "POST", json: { email, role } });
      setLink(r.passwordSetupLink);
      setEmail("");
      reload();
    } catch (e) {
      setErrs(fieldErrors(e));
      toast("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function update(u: AdminUser, patch: Partial<Pick<AdminUser, "role" | "isActive">>) {
    try {
      await api(`/api/admin/admin-users/${u.uid}`, { method: "PATCH", json: patch });
      toast("success", `${u.email} updated.`);
      reload();
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  return (
    <>
      <PageHeader
        title="Admin Users"
        description="There is no public sign-up. Invite people here; each gets a one-time link to set their own password."
        actions={
          <Button onClick={() => { setInviting(true); setLink(null); }}>
            <UserPlus className="h-4 w-4" /> Invite admin
          </Button>
        }
      />
      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <Spinner />}
      {data && data.length === 0 && <EmptyState title="No admin users" />}
      {data && data.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-cream text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3">Email</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Added</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.map((u) => (
                <tr key={u.uid} className="border-t border-line">
                  <td className="px-4 py-3">
                    {u.email} {u.uid === me.uid && <Badge>You</Badge>}
                  </td>
                  <td className="px-3 py-3">
                    <Select aria-label={`Role for ${u.email}`} value={u.role} disabled={u.uid === me.uid} onChange={(e) => update(u, { role: e.target.value as Role })} className="w-40">
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                    </Select>
                  </td>
                  <td className="px-3 py-3">{u.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Disabled</Badge>}</td>
                  <td className="px-3 py-3 text-xs text-muted">{u.createdAt ? new Date(u.createdAt).toLocaleDateString("en-IN") : "—"}</td>
                  <td className="px-4 py-3 text-right">
                    {u.uid !== me.uid && (
                      <Button size="sm" variant={u.isActive ? "secondary" : "primary"} onClick={() => update(u, { isActive: !u.isActive })}>
                        {u.isActive ? "Disable" : "Enable"}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-4 text-xs text-muted">
        Roles: Super Admin manages everything including admins · Admin also manages settings and deletes numbers · Manager manages numbers and campaigns · Analyst views and exports analytics.
      </p>

      {inviting && (
        <Modal
          open
          onClose={() => setInviting(false)}
          title="Invite admin"
          footer={
            link ? (
              <Button onClick={() => setInviting(false)}>Done</Button>
            ) : (
              <>
                <Button variant="secondary" onClick={() => setInviting(false)}>Cancel</Button>
                <Button onClick={invite} loading={busy}>Create access</Button>
              </>
            )
          }
        >
          {link ? (
            <div className="space-y-3 text-sm">
              <p>Access created. Send this one-time password setup link to the new admin privately (it is shown only once):</p>
              <div className="flex gap-2">
                <Input readOnly value={link} aria-label="Password setup link" />
                <Button variant="secondary" aria-label="Copy link" onClick={() => navigator.clipboard.writeText(link).then(() => toast("success", "Link copied."))}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <Field label="Email" htmlFor="inv-email" error={errs.email}>
                <Input id="inv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label="Role" htmlFor="inv-role">
                <Select id="inv-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                  ))}
                </Select>
              </Field>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
