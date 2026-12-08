import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getPack } from "@/data/scores";
import ProofView from "./ProofView";

export const metadata: Metadata = { title: "BAGRUNNER · The data behind this run" };

async function Proof({ params }: { params: PageProps<"/proof/[id]">["params"] }) {
  const { id } = await params;
  await connection();
  const pack = await getPack(id);
  if (!pack) notFound();
  return <ProofView pack={pack} />;
}

export default function ProofPage(props: PageProps<"/proof/[id]">) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-ink p-6 text-paper/60">Loading the data...</main>}>
      <Proof params={props.params} />
    </Suspense>
  );
}
