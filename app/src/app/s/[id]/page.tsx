import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { getPack, getScore } from "@/data/scores";

// A shared run: the card on X, and a one tap way to run the same wallet day.
export async function generateMetadata(props: PageProps<"/s/[id]">): Promise<Metadata> {
  await connection();
  const { id } = await props.params;
  const score = await getScore(id);
  const pack = score ? await getPack(score.packId) : null;
  if (!score || !pack) return { title: "BAGRUNNER" };
  const title = score.caught
    ? `The Dump caught me on wallet ${pack.wallet.short}'s real day`
    : `My bag $${Math.round(score.finalUsd).toLocaleString("en-US")} vs theirs $${Math.round(pack.ghost.final.usd).toLocaleString("en-US")}`;
  const image = `/api/og/score/${id}`;
  return {
    title: `BAGRUNNER · ${title}`,
    description: "Take over a real Solana wallet's real day. Outrun the Dump. Can you beat them?",
    openGraph: { title, images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, images: [image] },
  };
}

async function Shared({ params }: { params: PageProps<"/s/[id]">["params"] }) {
  await connection();
  const { id } = await params;
  const score = await getScore(id);
  const pack = score ? await getPack(score.packId) : null;
  if (!score || !pack)
    return (
      <main className="grid min-h-screen place-items-center bg-ink p-8 text-center">
        <div>
          <p className="font-display text-2xl">That run is gone.</p>
          <Link href="/" className="font-display mt-6 inline-block rounded-full bg-gold px-8 py-3 text-ink">
            Run today&apos;s wallet
          </Link>
        </div>
      </main>
    );
  return (
    <main className="grid min-h-screen place-items-center bg-ink p-6">
      <div className="w-full max-w-2xl text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/og/score/${id}`} alt="The run's result card" className="w-full rounded-2xl ring-1 ring-white/10" />
        <p className="font-display mt-8 text-2xl">Can you beat them?</p>
        <p className="mt-2 text-paper/65">Same wallet, same real day. Your lanes.</p>
        <p className="mt-2 text-[12px] text-paper/45">
          Data by{" "}
          <a className="underline" href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer">
            CoinGecko API
          </a>
        </p>
        <a href={`/play?pack=${pack.id}`} className="font-display mt-6 inline-block rounded-full bg-gold px-10 py-4 text-xl text-ink shadow-[0_0_48px_rgba(255,200,61,0.45)]">
          RUN IT
        </a>
      </div>
    </main>
  );
}

export default function SharedRun(props: PageProps<"/s/[id]">) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-ink" />}>
      <Shared params={props.params} />
    </Suspense>
  );
}
