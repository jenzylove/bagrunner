"use client";

import dynamic from "next/dynamic";

// wallet code loads in the browser only
const ClaimClient = dynamic(() => import("./ClaimClient"), { ssr: false, loading: () => <main className="fixed inset-0 bg-ink" /> });

export default function ClaimLoader(props: { scoreId: string; token: string; packId: string }) {
  return <ClaimClient {...props} />;
}
