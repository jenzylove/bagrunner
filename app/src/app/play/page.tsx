import type { Metadata } from "next";
import { Suspense } from "react";
import type { LeakKind } from "@/pack/verdict";
import PlayClient, { LoadingShell } from "./PlayClient";

const TRAINABLE = ["sold_early", "bought_top", "held_drop", "missed_rise"];

export const metadata: Metadata = { title: "BAGRUNNER · Run" };

async function Play({ searchParams }: { searchParams: PageProps<"/play">["searchParams"] }) {
  const sp = await searchParams;
  const pack = typeof sp.pack === "string" ? sp.pack : undefined;
  return <PlayClient pack={pack} next={sp.next === "1"} own={sp.own === "1"} mode={sp.mode === "trenches" || sp.mode === "read" ? sp.mode : "daily"}
      train={TRAINABLE.includes(String(sp.train)) ? (sp.train as LeakKind) : null}
    />;
}

export default function PlayPage(props: PageProps<"/play">) {
  return (
    <Suspense fallback={<LoadingShell />}>
      <Play searchParams={props.searchParams} />
    </Suspense>
  );
}
