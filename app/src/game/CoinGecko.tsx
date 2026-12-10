// Credit for the data that drives every run: the CoinGecko mark, linking to the CoinGecko API.
export const CG_URL = "https://www.coingecko.com/en/api";

export function CoinGeckoBadge({ label = "Data by CoinGecko", className = "" }: { label?: string; className?: string }) {
  return (
    <a
      href={CG_URL}
      target="_blank"
      rel="noreferrer"
      className={`pointer-events-auto inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full bg-[#8dc63f]/15 py-1 pr-3 pl-1 text-[12px] font-semibold text-[#b5e36b] ring-1 ring-[#8dc63f]/40 transition hover:bg-[#8dc63f]/25 ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/coingecko-mark.png" alt="CoinGecko" width={20} height={20} className="h-5 w-5 rounded-full" />
      {label}
    </a>
  );
}

/** The same credit, flat: part of the bottom bar rather than a badge on top of it. */
export function CoinGeckoCredit({ className = "" }: { className?: string }) {
  return (
    <a href={CG_URL} target="_blank" rel="noreferrer" className={`pointer-events-auto inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] text-paper/55 transition hover:text-paper ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/coingecko-mark.png" alt="CoinGecko" width={14} height={14} className="h-3.5 w-3.5 rounded-full" />
      Data by CoinGecko
    </a>
  );
}
