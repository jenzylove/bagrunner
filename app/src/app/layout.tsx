import type { Metadata, Viewport } from "next";
import "@fontsource/unbounded/500.css";
import "@fontsource/unbounded/800.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/700.css";
import "./globals.css";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "BAGRUNNER",
  description: "Take over a real Solana wallet's real day. Outrun the Dump. See if you'd have done better than them.",
  openGraph: { title: "BAGRUNNER", description: "Take over a real Solana wallet's real day. Outrun the Dump.", type: "website" },
  twitter: { card: "summary_large_image", title: "BAGRUNNER", description: "Take over a real Solana wallet's real day. Outrun the Dump." },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#07050f" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-ink text-paper">{children}</body>
    </html>
  );
}
