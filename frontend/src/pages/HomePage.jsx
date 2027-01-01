import { Link, useOutletContext } from "react-router-dom";

const STATS = [
  { label: "Indian Species", value: "20" },
  { label: "Top-1 / Top-3", value: "81.59% / 93.41%" },
  { label: "Safe / Caution / Ven.", value: "14 / 4 / 2" },
  { label: "MobileNetV3-Small", value: "6.29 MB" },
];

export default function HomePage() {
  const outlet = useOutletContext() || {};
  const backendStatus = outlet.backendStatus || "idle";

  return (
    <main className="flex flex-1 flex-col gap-6 pt-6 lg:gap-7 lg:pt-8">
      {/* Lean Hero Card */}
      <section className="rounded-2xl border border-white/15 bg-[#0c1a28]/40 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/10 backdrop-blur-xl sm:p-10">
        <div className="max-w-2xl space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-emerald-400"
              />
              Indian Insects Field Guide
            </span>

            {backendStatus === "waking" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-1 text-[11px] font-medium text-amber-200">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400 motion-reduce:animate-none"
                />
                Scanner waking up…
              </span>
            )}

            {backendStatus === "ready" && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-3 py-1 text-[11px] font-medium text-emerald-200">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                />
                Scanner ready
              </span>
            )}
          </div>

          <h1 className="text-balance text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
            Identify backyard insects &amp; spot dangerous look-alikes.
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-slate-200 sm:text-base">
            Upload a photo to classify 20 Indian insect species with safety
            badges, Grad-CAM AI focus heatmaps, voice readout, and grounded
            field-guide Q&amp;A.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/scan"
              className="min-h-11 inline-flex items-center justify-center touch-manipulation rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#0a1929] shadow-[0_8px_24px_rgba(0,0,0,0.28)] transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929]"
            >
              Scan an Insect
            </Link>
          </div>
        </div>
      </section>

      {/* Compact Verified v1.0.0 Stats Strip */}
      <section
        aria-label="Verified model stats"
        className="grid grid-cols-2 gap-3 rounded-2xl border border-white/15 bg-[#0c1a28]/40 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/10 backdrop-blur-xl sm:p-5 lg:grid-cols-4"
      >
        {STATS.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3"
          >
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300/80">
              {stat.label}
            </p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-white sm:text-xl">
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      {/* Mimicry Pair & Rare Highlight */}
      <section
        aria-label="Featured species highlights"
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        {/* Mimicry Pair Card */}
        <article className="rounded-2xl border border-white/15 bg-[#0c1a28]/40 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/10 backdrop-blur-xl lg:col-span-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300/80">
            Mimicry Safety Pair
          </p>
          <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-white">
            Harmless Look-Alike vs. Potent Stinger
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
            BioDex flags close runner-ups whenever a harmless mimic resembles a
            venomous species at 15% or higher confidence.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                />
                Harmless
              </span>
              <p className="mt-2.5 text-sm font-semibold text-white">
                Wasp Moth
              </p>
              <p className="text-xs italic text-slate-300">
                <span translate="no">Amata polymorpha</span>
              </p>
            </div>

            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-medium text-rose-300">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-rose-400"
                />
                Venomous
              </span>
              <p className="mt-2.5 text-sm font-semibold text-white">
                Greater Banded Hornet
              </p>
              <p className="text-xs italic text-slate-300">
                <span translate="no">Vespa tropica</span>
              </p>
            </div>
          </div>
        </article>

        {/* Rare Glow Highlight Card */}
        <article className="flex flex-col justify-between rounded-2xl border border-violet-400/50 bg-[#14142b]/45 p-6 shadow-[0_12px_44px_rgba(139,92,246,0.28)] ring-1 ring-inset ring-violet-300/25 backdrop-blur-xl lg:col-span-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-violet-300/40 bg-gradient-to-r from-violet-500/35 via-fuchsia-500/30 to-amber-400/30 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-100">
                Rare
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                />
                Harmless
              </span>
            </div>

            <h2 className="mt-3 text-xl font-semibold tracking-tight text-white">
              Jewel Beetle
            </h2>
            <p className="text-xs italic text-slate-300">
              <span translate="no">Sternocera chrysis</span>
            </p>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
              Metallic emerald-and-copper beetle most often spotted clinging to
              acacia and thorny scrub during monsoon months.
            </p>
          </div>

          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-violet-200/80">
            Featured Rare Entry · Dry Deciduous Scrub
          </p>
        </article>
      </section>

      {/* Disclaimer Footer */}
      <footer className="mt-auto rounded-2xl border border-white/10 bg-[#0c1a28]/35 px-5 py-3.5 text-center text-xs text-slate-300">
        Informational field guide only — not medical advice. Never touch or
        handle an unidentified insect, especially if flagged{" "}
        <span className="font-medium text-amber-300">Caution</span> or{" "}
        <span className="font-medium text-rose-300">Venomous</span>.
      </footer>
    </main>
  );
}
