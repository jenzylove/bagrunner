/**
 * The name, set once in the exact place the title keeps it. The loading screen and the title share this, so the
 * name appears one time and stays put while the city loads behind it; it never vanishes and writes itself again.
 */
export function Name({ glow = false }: { glow?: boolean }) {
  return (
    <span className="font-display whitespace-nowrap text-[11vw] leading-none drop-shadow-[0_4px_30px_rgba(0,0,0,0.8)] sm:text-[110px]" aria-label="BAGRUNNER">
      BAG<span className={`${glow ? "gold-glow " : ""}inline-block text-gold`}>RUNNER</span>
    </span>
  );
}

/** What shows while the 3D city loads: the name where the title will hold it, and a quiet loading line. */
export function LoadingShell({ over = false }: { over?: boolean }) {
  return (
    <div className={`${over ? "absolute z-40" : "fixed"} inset-0 flex flex-col items-center justify-center bg-ink text-paper`}>
      <Name />
      {/* the title's lines, held invisible so the name sits exactly where it will stay */}
      <span aria-hidden className="invisible mt-8 px-6 text-center text-[22px] font-semibold leading-tight sm:text-3xl">
        Can you beat the trenches?
      </span>
      <span aria-hidden className="invisible mt-2 px-6 text-center text-[14px] sm:text-base">
        Run a real Solana wallet&apos;s real day.
      </span>
      <span className="mt-14 animate-pulse text-[12px] uppercase tracking-[0.32em] text-paper/35">Loading the city</span>
    </div>
  );
}
