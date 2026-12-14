import { redirect } from "next/navigation";
import Link from "next/link";
import { connection } from "next/server";
import { getSettings } from "@/services/settings";

/** Renders the policy text saved in Landing Page Settings, or redirects to the external URL if one is set. */
export async function PolicyPage({ kind }: { kind: "privacy" | "terms" }) {
  await connection(); // always read the latest saved text at request time
  const settings = await getSettings();
  const site = settings.siteConfiguration;
  const url = kind === "privacy" ? site.privacyPolicyUrl : site.termsUrl;
  if (url) redirect(url);
  const body = kind === "privacy" ? site.privacyPolicyText : site.termsText;
  const title = kind === "privacy" ? "Privacy Policy" : "Terms & Conditions";
  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-5 py-12">
      <Link href="/" className="text-sm text-primary">
        ← Back
      </Link>
      <h1 className="mt-4 font-display text-3xl font-semibold text-forest">{title}</h1>
      {body ? (
        <div className="mt-6 whitespace-pre-line leading-relaxed text-ink">{body}</div>
      ) : (
        <p className="mt-6 text-muted">This page has not been published yet. Please contact {site.brandName} for details.</p>
      )}
    </main>
  );
}
