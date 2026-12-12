/** What shows while the 3D city loads: the name and the promise, never a black screen or a stuttering city. */
export function LoadingShell({ over = false }: { over?: boolean }) {
  return (
    <div className={`${over ? "absolute z-40" : "fixed"} inset-0 flex flex-col items-center justify-center bg-ink text-paper`}>
      <span className="font-display whitespace-nowrap text-[11vw] leading-none opacity-30 sm:text-[110px]" aria-label="BAGRUNNER">
        BAG<span className="text-gold">RUNNER</span>
      </span>
      <span className="mt-8 px-6 text-center text-[15px] text-paper/50">Run a real Solana wallet&apos;s real day.</span>
      <span className="mt-10 animate-pulse text-[12px] uppercase tracking-[0.3em] text-paper/35">Loading the city</span>
    </div>
  );
}
