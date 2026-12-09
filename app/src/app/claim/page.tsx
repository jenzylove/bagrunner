import type { Metadata } from "next";
import { Suspense } from "react";
import ClaimLoader from "./ClaimLoader";

export const metadata: Metadata = { title: "BAGRUNNER · Save your run" };

async function Claim({ searchParams }: { searchParams: PageProps<"/claim">["searchParams"] }) {
  const sp = await searchParams;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return <ClaimLoader scoreId={str(sp.s)} token={str(sp.t)} packId={str(sp.p)} />;
}

export default function ClaimPage(props: PageProps<"/claim">) {
  return (
    <Suspense fallback={<main className="fixed inset-0 bg-ink" />}>
      <Claim searchParams={props.searchParams} />
    </Suspense>
  );
}
