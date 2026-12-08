import type { Metadata, Viewport } from "next";
import "@fontsource/bungee/400.css";
import "@fontsource-variable/anybody/standard.css";
import "./globals.css";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "BAGRUNNER",
  description: "Take over a real Solana wallet's real day. Outrun the Dump. See if you'd have done better than them.",
  openGraph: { title: "BAGRUNNER", description: "Take over a real Solana wallet's real day. Outrun the Dump.", type: "website", images: [{ url: "/api/og/daily", width: 800, height: 800 }] },
  twitter: { card: "summary", title: "BAGRUNNER", description: "Take over a real Solana wallet's real day. Outrun the Dump.", images: ["/api/og/daily"] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#07050f" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-ink text-paper">{children}</body>
    </html>
  );
}
