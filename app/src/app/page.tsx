import { Suspense } from "react";
import PlayClient from "./play/PlayClient";

// The front door is the run itself: today's Daily Wallet dossier, one tap on RUN.
export default function Home() {
  return (
    <Suspense fallback={<main className="fixed inset-0 bg-ink" />}>
      <PlayClient />
    </Suspense>
  );
}
