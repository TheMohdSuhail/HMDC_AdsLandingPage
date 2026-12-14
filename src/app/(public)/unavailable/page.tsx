import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicMessage } from "@/components/landing/public-message";

export const metadata: Metadata = { title: "Please try again", robots: { index: false, follow: false } };

const MESSAGES: Record<string, { title: string; message: string }> = {
  inactive: {
    title: "This offer is no longer active",
    message: "This campaign has ended. Please visit herbalmaza.com or check our latest posts for current offers.",
  },
  unavailable: {
    title: "WhatsApp chat is unavailable right now",
    message: "We couldn't connect you to our team at the moment. Please try again shortly.",
  },
  busy: { title: "Please wait a moment", message: "We received many requests from your connection. Please try again in a minute." },
  error: { title: "Something went wrong", message: "We couldn't open WhatsApp just now. Please try again in a moment." },
};

async function Content({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const reason = typeof sp.reason === "string" ? sp.reason : "error";
  const m = MESSAGES[reason] ?? MESSAGES.error!;
  return <PublicMessage title={m.title} message={m.message} retry={reason !== "inactive"} />;
}

export default function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={null}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
