import type { Metadata, Viewport } from "next";
import "./globals.css";

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://go.herbalmaza.com";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: "Herbal Maza | Dr. Yunus Malik", template: "%s | Herbal Maza" },
  description: "Connect with the Herbal Maza team on WhatsApp for wellness guidance and product assistance.",
  applicationName: "Herbal Maza",
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#173D32",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      {/* Browser extensions (e.g. Grammarly) add attributes to <body> before React loads. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
