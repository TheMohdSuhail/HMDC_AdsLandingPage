"use client";

import { useState } from "react";
import { sendPasswordResetEmail } from "firebase/auth";
import { logout, useAdmin } from "@/components/navigation/admin-shell";
import { Button, Card, PageHeader } from "@/components/ui";
import { useToast } from "@/components/ui/toast";
import { ROLE_LABELS } from "@/lib/auth/roles";
import { clientAuth } from "@/lib/firebase/client";

export default function ProfilePage() {
  const admin = useAdmin();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  async function reset() {
    setBusy(true);
    try {
      await sendPasswordResetEmail(await clientAuth(), admin.email, { url: `${window.location.origin}/admin/login` });
      toast("success", `Password reset email sent to ${admin.email}.`);
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader title="Profile" />
      <Card className="max-w-lg space-y-4">
        <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
          <dt className="text-muted">Email</dt>
          <dd>{admin.email}</dd>
          <dt className="text-muted">Role</dt>
          <dd>{ROLE_LABELS[admin.role]}</dd>
        </dl>
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          <Button variant="secondary" onClick={reset} loading={busy}>Send password reset email</Button>
          <Button variant="danger" onClick={logout}>Log out everywhere</Button>
        </div>
        <p className="text-xs text-muted">Logging out revokes your sessions on all devices.</p>
      </Card>
    </>
  );
}
