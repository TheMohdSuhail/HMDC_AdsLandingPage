import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminShell } from "@/components/navigation/admin-shell";
import { Spinner } from "@/components/ui";
import { getCurrentAdmin } from "@/lib/auth/server-session";

/** Server-side gate: every dashboard page verifies the session cookie and admin role. */
async function Gate({ children }: { children: React.ReactNode }) {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return <AdminShell admin={admin}>{children}</AdminShell>;
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-cream"><Spinner label="Checking your session" /></div>}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
