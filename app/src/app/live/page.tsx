import type { Metadata } from "next";
import LiveClient from "./LiveClient";

export const metadata: Metadata = {
  title: "BAGRUNNER · Live call",
  description: "A real moment on a trending Solana pool, right now. Call SELL, HOLD or BUY MORE before it closes; the next 90 minutes of real price grade it.",
};

export default function LivePage() {
  return <LiveClient />;
}
