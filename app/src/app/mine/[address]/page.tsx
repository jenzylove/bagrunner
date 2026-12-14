import type { Metadata } from "next";
import { Suspense } from "react";
import { MineView } from "../MineClient";

export const metadata: Metadata = { title: "BAGRUNNER · Graded trades" };

async function View({ params, searchParams }: PageProps<"/mine/[address]">) {
  const { address } = await params;
  const sp = await searchParams;
  return <MineView address={address} sample={sp.sample === "1"} />;
}

export default function MineAddressPage(props: PageProps<"/mine/[address]">) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-ink p-6 text-paper/60">Loading…</main>}>
      <View {...props} />
    </Suspense>
  );
}
