"use client";

// Loaded only after a run ends: wallet and sign in code never ships with the first page.
import { AccountProvider } from "@/wallet/Account";
import { AfterRun } from "./AfterRun";

export default function AfterRunWithAccount(props: React.ComponentProps<typeof AfterRun>) {
  return (
    <AccountProvider>
      <AfterRun {...props} />
    </AccountProvider>
  );
}
