"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useState, type ReactNode } from "react";
import { BarChart3, LayoutDashboard, LogOut, Megaphone, Menu, Paintbrush, Phone, Radar, User, Users, X } from "lucide-react";
import type { AdminContext } from "@/lib/auth/guard";
import { can, ROLE_LABELS, type Permission } from "@/lib/auth/roles";
import { api } from "@/lib/utils/api-client";
import { cn } from "@/components/ui";

const NAV: { href: string; label: string; icon: typeof LayoutDashboard; permission?: Permission }[] = [
  { href: "/admin/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/numbers", label: "WhatsApp Numbers", icon: Phone },
  { href: "/admin/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/settings", label: "Landing Page Settings", icon: Paintbrush },
  { href: "/admin/tracking", label: "Tracking Settings", icon: Radar },
  { href: "/admin/users", label: "Admin Users", icon: Users, permission: "manage_admins" },
  { href: "/admin/profile", label: "Profile", icon: User },
];

const AdminCtx = createContext<AdminContext | null>(null);
export function useAdmin(): AdminContext {
  const a = useContext(AdminCtx);
  if (!a) throw new Error("useAdmin outside AdminShell");
  return a;
}

export async function logout() {
  try {
    await api("/api/auth/session", { method: "DELETE" });
  } finally {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload so the server re-reads the session cookie
    window.location.href = "/admin/login";
  }
}

export function AdminShell({ admin, children }: { admin: AdminContext; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const items = NAV.filter((n) => !n.permission || can(admin.role, n.permission));

  const nav = (
    <nav aria-label="Admin" className="flex flex-1 flex-col gap-1 p-3">
      {items.map((n) => {
        const active = pathname === n.href || pathname.startsWith(`${n.href}/`);
        const Icon = n.icon;
        return (
          <Link
            key={n.href}
            href={n.href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition",
              active ? "bg-white/12 font-medium text-white" : "text-white/70 hover:bg-white/8 hover:text-white",
            )}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            {n.label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={logout}
        className="mt-auto flex items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-white/70 hover:bg-white/8 hover:text-white"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" /> Logout
      </button>
    </nav>
  );

  const brand = (
    <div className="border-b border-white/10 px-5 py-5">
      <p className="font-display text-lg font-semibold text-white">Herbal Maza Admin</p>
      <p className="mt-0.5 truncate text-xs text-white/60">
        {admin.email} · {ROLE_LABELS[admin.role]}
      </p>
    </div>
  );

  return (
    <AdminCtx value={admin}>
      <div className="min-h-dvh bg-cream lg:pl-64">
        <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-forest lg:flex">
          {brand}
          {nav}
        </aside>

        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-forest px-4 py-3 lg:hidden">
          <p className="font-display font-semibold text-white">Herbal Maza Admin</p>
          <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="rounded p-1 text-white">
            <Menu className="h-6 w-6" />
          </button>
        </div>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
            <aside className="relative flex h-full w-72 flex-col bg-forest">
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-4 text-white">
                <X className="h-5 w-5" />
              </button>
              {brand}
              {nav}
            </aside>
          </div>
        )}

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </AdminCtx>
  );
}
