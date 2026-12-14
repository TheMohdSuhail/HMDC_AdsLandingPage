import type { Metadata } from "next";
import { unstable_rethrow } from "next/navigation";
import { cache, Suspense } from "react";
import { LandingView } from "@/components/landing/landing-view";
import { PublicMessage } from "@/components/landing/public-message";
import { attributionFromParams } from "@/lib/analytics/attribution";
import { logError } from "@/lib/http/log";
import { safeSlug } from "@/lib/validation/schemas";
import { loadPublicConfig } from "@/services/campaigns/public";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

const CANONICAL = "/";

/** Metadata and page share one Firestore read per request. */
const getConfig = cache(loadPublicConfig);

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const sp = await searchParams;
  const hasCampaign = !!first(sp.campaign);
  try {
    const config = await getConfig(first(sp.campaign));
    const title = `${config.doctorName} | ${config.brandName}`;
    return {
      title: { absolute: title },
      description: config.description,
      // Every campaign variation points at the single canonical page and is not indexed itself.
      alternates: { canonical: CANONICAL },
      robots: hasCampaign ? { index: false, follow: true } : { index: true, follow: true },
      openGraph: {
        type: "website",
        url: CANONICAL,
        title,
        description: config.description,
        siteName: config.brandName,
        images: config.doctorImageUrl.endsWith(".svg") ? undefined : [{ url: config.doctorImageUrl }],
      },
      twitter: { card: "summary_large_image", title, description: config.description },
    };
  } catch (err) {
    unstable_rethrow(err);
    return { alternates: { canonical: CANONICAL }, robots: { index: !hasCampaign, follow: true } };
  }
}

async function Landing({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const rawSlug = first(sp.campaign);
  let config;
  try {
    config = await getConfig(rawSlug);
  } catch (err) {
    unstable_rethrow(err);
    logError("landing.load", err);
    return (
      <PublicMessage
        title="We'll be right back"
        message="Our page is having a temporary problem. Please try again in a moment."
        retry
      />
    );
  }

  const attribution = attributionFromParams((k) => first(sp[k]));
  const href = new URLSearchParams();
  const slug = safeSlug(rawSlug);
  if (slug) href.set("campaign", slug);
  const map: Record<string, string> = {
    utm_source: attribution.utmSource,
    utm_medium: attribution.utmMedium,
    utm_campaign: attribution.utmCampaign,
    utm_content: attribution.utmContent,
    utm_term: attribution.utmTerm,
    fbclid: attribution.fbclid,
  };
  for (const [k, v] of Object.entries(map)) if (v) href.set(k, v);
  const ctaHref = `/api/public/whatsapp-redirect${href.size ? `?${href.toString()}` : ""}`;

  if (config.status === "inactive") {
    return (
      <PublicMessage
        title="This offer is no longer active"
        message="This campaign has ended. You can still reach our team on WhatsApp."
        ctaHref={ctaHref}
        ctaText={config.ctaText}
      />
    );
  }

  return <LandingView config={config} ctaHref={ctaHref} attribution={attribution} />;
}

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<LandingSkeleton />}>
      <Landing searchParams={searchParams} />
    </Suspense>
  );
}

function LandingSkeleton() {
  return (
    <div className="min-h-dvh bg-cream" aria-busy="true" aria-label="Loading">
      <div className="mx-auto max-w-6xl px-5 py-4">
        <div className="h-10 w-40 animate-pulse rounded bg-line" />
      </div>
      <div className="mx-auto grid max-w-6xl gap-8 px-5 pt-4 md:grid-cols-2">
        <div className="mx-auto aspect-[5/6] w-full max-w-[19rem] animate-pulse rounded-[1.6rem] bg-line md:order-2" />
        <div className="space-y-4">
          <div className="h-10 w-4/5 animate-pulse rounded bg-line" />
          <div className="h-5 w-full animate-pulse rounded bg-line" />
          <div className="h-14 w-full animate-pulse rounded-full bg-line sm:w-72" />
        </div>
      </div>
    </div>
  );
}
