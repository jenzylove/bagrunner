import type { Metadata } from "next";
import { Suspense } from "react";
import MeClient from "./MeClient";

const KEY_RE = /^(dev-[a-z0-9]{6,24}|[1-9A-HJ-NP-Za-km-z]{32,44})$/;

export async function generateMetadata({ searchParams }: PageProps<"/me">): Promise<Metadata> {
  const sp = await searchParams;
  const key = typeof sp.key === "string" && KEY_RE.test(sp.key) ? sp.key : null;
  const title = "BAGRUNNER · Trench Profile";
  const description = "How one player calls the real Solana trenches: where they stand, their pattern, and the moment that costs them most.";
  if (!key) return { title, description };
  const img = `/api/og/profile/${key}`;
  return { title, description, openGraph: { title, description, images: [{ url: img, width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: [img] } };
}

async function Me({ searchParams }: { searchParams: PageProps<"/me">["searchParams"] }) {
  const sp = await searchParams;
  const key = typeof sp.key === "string" && KEY_RE.test(sp.key) ? sp.key : null;
  return <MeClient shared={key} />;
}

export default function MePage(props: PageProps<"/me">) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-ink" />}>
      <Me searchParams={props.searchParams} />
    </Suspense>
  );
}
