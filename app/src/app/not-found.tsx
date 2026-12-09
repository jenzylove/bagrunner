import Link from "next/link";
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-ink p-8 text-center">
      <div>
        <p className="font-display text-3xl">Off the road.</p>
        <p className="mt-3 text-paper/65">There is nothing at this address. Today&apos;s wallet is waiting.</p>
        <Link href="/" className="font-display mt-6 inline-block rounded-full bg-gold px-8 py-3 text-ink">
          Run today&apos;s wallet
        </Link>
      </div>
    </main>
  );
}
