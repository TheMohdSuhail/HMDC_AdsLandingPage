import type { Metadata } from "next";
import { Suspense } from "react";
import { PolicyPage } from "@/components/landing/policy-page";

export const metadata: Metadata = { title: "Terms & Conditions", alternates: { canonical: "/terms" } };

export default function Page() {
  return (
    <Suspense fallback={<main className="min-h-dvh" />}>
      <PolicyPage kind="terms" />
    </Suspense>
  );
}
