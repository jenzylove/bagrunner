import type { Metadata } from "next";
import { MineStart } from "./MineClient";

export const metadata: Metadata = {
  title: "BAGRUNNER · Grade real trades",
  description: "Paste any Solana wallet: every buy and sell from its last two weeks graded against what the price did next, and the habit that cost the most.",
};

export default function MinePage() {
  return <MineStart />;
}
