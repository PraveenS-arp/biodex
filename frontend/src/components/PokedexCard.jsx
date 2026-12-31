import { useState } from "react";
import FieldGuideChat from "./FieldGuideChat";
import { useSpeech } from "../hooks/useSpeech";

const SAFETY_BADGES = {
  Harmless: {
    pill: "bg-emerald-400/15 text-emerald-300 border border-emerald-400/30",
    dot: "bg-emerald-400",
    bar: "bg-gradient-to-r from-emerald-400 to-teal-300",
    text: "text-emerald-300",
    label: "Harmless",
  },
  Caution: {
    pill: "bg-amber-400/15 text-amber-300 border border-amber-400/30",
    dot: "bg-amber-400",
    bar: "bg-gradient-to-r from-amber-400 to-yellow-300",
    text: "text-amber-300",
    label: "Caution",
  },
  Venomous: {
    pill: "bg-rose-500/15 text-rose-300 border border-rose-500/30",
    dot: "bg-rose-400",
    bar: "bg-gradient-to-r from-rose-500 to-orange-400",
    text: "text-rose-300",
    label: "Venomous",
  },
};

const RARITY_BADGES = {
  Common: {
    pill: "border border-white/20 bg-white/[0.08] text-slate-200",
    dot: "bg-slate-300",
    icon: null,
  },
  Uncommon: {
    pill: "border border-sky-400/35 bg-sky-400/15 text-sky-200",
    dot: "bg-sky-300",
    icon: null,
  },
  Rare: {
    pill: "border border-violet-300/60 bg-gradient-to-r from-violet-500/25 via-fuchsia-500/20 to-amber-400/20 text-violet-100 shadow-[0_0_20px_rgba(167,139,250,0.35)]",
    dot: "bg-amber-300",
    icon: "✨",
  },
};

const DEFAULT_LOW_CONFIDENCE_TIP =
  "Move closer in bright, even light and center the subject against a plain background.";

function toClampedPct(confidence) {
  const num = Number(confidence);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num * 100)));
}

function ConfidenceBar({ label, pct, colorClass = "bg-emerald-400" }) {
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-white/10"
      role="meter"
      aria-label={`${label} confidence`}
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={`${pct}%`}
    >
      <div
        className={`h-full w-full origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none ${colorClass}`}
        style={{ transform: `scaleX(${pct / 100})` }}
      />
    </div>
  );
}

export default function PokedexCard({
  result,
  imageUrl,
  onReset,
  onRequestGradCam,
  savedToLog = false,
  disabled = false,
}) {
  const [showGradCam, setShowGradCam] = useState(false);
  const [cachedGradCam, setCachedGradCam] = useState(null);
  const [gradCamLoading, setGradCamLoading] = useState(false);
  const [gradCamError, setGradCamError] = useState("");
  const { isSupported: speechSupported, isSpeaking, speak, stop } = useSpeech();

  if (!result) return null;

  const isLowConfidence = result.status === "low_confidence";
  const gradCamSrc = cachedGradCam || result.gradCamImage || null;
  const canToggleGradCam = Boolean(gradCamSrc || onRequestGradCam);

  const handleToggleGradCam = async () => {
    if (showGradCam) {
      setShowGradCam(false);
      return;
    }

    if (gradCamSrc) {
      setGradCamError("");
      setShowGradCam(true);
      return;
    }

    if (!onRequestGradCam || gradCamLoading) return;
    setGradCamLoading(true);
    setGradCamError("");
    try {
      const overlayUrl = await onRequestGradCam();
      if (overlayUrl) {
        setCachedGradCam(overlayUrl);
        setShowGradCam(true);
      } else {
        setGradCamError("AI focus map is unavailable for this photo.");
      }
    } catch (err) {
      setGradCamError(err?.message || "Could not load AI focus map.");
    } finally {
      setGradCamLoading(false);
    }
  };

  const predictions = Array.isArray(result.topPredictions)
    ? result.topPredictions
    : [];
  const primary = predictions[0] ?? null;
  const secondaryGuesses = predictions
    .slice(1, 3)
    .filter((guess) => toClampedPct(guess?.confidence) >= 1);
  const primaryPct = toClampedPct(primary?.confidence);

  const details = result.details ?? {};
  const safetyKey = Object.hasOwn(SAFETY_BADGES, details.safety)
    ? details.safety
    : "Caution";
  const safety = SAFETY_BADGES[safetyKey];
  const isVenomous = !isLowConfidence && safetyKey === "Venomous";
  const safetyWarning = result.safetyWarning ?? null;

  const commonName =
    details.commonName || primary?.commonName || "Unknown Species";
  const scientificName = details.scientificName || "Unknown";
  const rarity = details.rarity || "Unknown";
  const normalizedRarity =
    typeof rarity === "string" ? rarity.trim().toLowerCase() : "";
  const rarityKey =
    normalizedRarity === "rare"
      ? "Rare"
      : normalizedRarity === "uncommon"
        ? "Uncommon"
        : normalizedRarity === "common"
          ? "Common"
          : "Unknown";
  const rarityBadge = RARITY_BADGES[rarityKey] ?? {
    pill: "border border-white/15 bg-white/[0.06] text-slate-300",
    dot: "bg-slate-400",
    icon: null,
  };
  const isRare = !isLowConfidence && rarityKey === "Rare";

  const regionsText =
    Array.isArray(details.regions) && details.regions.length > 0
      ? details.regions.join(", ")
      : "Unknown";
  const habitatText = details.habitat || "Unknown";
  const tipText =
    details.tip || details.habitat || DEFAULT_LOW_CONFIDENCE_TIP;
  const summaryText = details.fallbackSummary || "No summary available.";

  const imageAlt = isLowConfidence ? "Uploaded photo" : commonName;

  const handleToggleEntrySpeech = () => {
    if (isSpeaking) {
      stop();
      return;
    }
    const text = isLowConfidence
      ? `Low confidence result. Not sure. Try a closer, well-lit photo. ${summaryText} Tip: ${tipText}`
      : `${commonName}. Safety rating: ${safety.label}. ${summaryText} Habitat: ${habitatText}`;
    speak(text);
  };

  return (
    <article className="mx-auto w-full max-w-7xl">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Frosted Specimen Photo + Balanced Metadata */}
        <div
          className={`rounded-2xl border p-4 ring-1 ring-inset backdrop-blur-xl sm:p-5 lg:col-span-7 ${
            isRare
              ? "border-violet-400/50 bg-[#14142b]/45 shadow-[0_12px_44px_rgba(139,92,246,0.28)] ring-violet-300/25"
              : "border-white/15 bg-[#0c1a28]/40 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-white/10"
          }`}
        >
          <div
            className={`relative overflow-hidden rounded-xl border bg-black/30 ${
              isRare
                ? "border-violet-300/40 ring-1 ring-violet-400/25"
                : "border-white/10"
            }`}
          >
            {imageUrl ? (
              <>
                <img
                  src={imageUrl}
                  alt={imageAlt}
                  className="aspect-[4/3] w-full object-cover"
                />
                {gradCamSrc && (
                  <img
                    src={gradCamSrc}
                    alt={`AI focus heatmap on ${imageAlt}`}
                    className={`absolute inset-0 h-full w-full bg-[#06101b]/95 object-contain transition-opacity duration-300 motion-reduce:transition-none ${
                      showGradCam
                        ? "opacity-100"
                        : "pointer-events-none opacity-0"
                    }`}
                  />
                )}
                {showGradCam && gradCamSrc && (
                  <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-white/20 bg-black/60 px-3 py-1 text-[11px] font-medium text-white">
                    224×224 model crop
                  </span>
                )}
              </>
            ) : (
              <div
                className="flex aspect-[4/3] w-full items-center justify-center bg-white/[0.04] px-6 text-center"
                role="img"
                aria-label={imageAlt}
              >
                <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-400">
                  No photo attached
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-col items-center gap-3">
            {canToggleGradCam && imageUrl && (
              <button
                type="button"
                onClick={handleToggleGradCam}
                aria-pressed={showGradCam}
                disabled={gradCamLoading || disabled}
                className={`min-h-11 touch-manipulation rounded-full border px-5 py-2 text-xs font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929] disabled:cursor-not-allowed disabled:opacity-50 ${
                  showGradCam
                    ? "border-emerald-400/40 bg-emerald-400/20 text-emerald-200"
                    : "border-white/15 bg-white/[0.08] text-white hover:bg-white/15"
                }`}
              >
                {gradCamLoading
                  ? "Loading AI Focus…"
                  : showGradCam
                    ? "Hide AI Focus"
                    : "Show AI Focus"}
              </button>
            )}

            {!isLowConfidence && (
              <div className="flex flex-wrap items-center justify-center gap-3 pt-0.5">
                <span
                  className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${safety.pill}`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-2 w-2 rounded-full ${safety.dot}`}
                  />
                  {safety.label}
                </span>

                <span
                  className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${rarityBadge.pill}`}
                >
                  {rarityBadge.icon ? (
                    <span aria-hidden="true" className="text-sm leading-none">
                      {rarityBadge.icon}
                    </span>
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`h-2 w-2 rounded-full ${rarityBadge.dot}`}
                    />
                  )}
                  <span>Rarity: {rarity}</span>
                </span>
              </div>
            )}
          </div>

          {gradCamError && (
            <p
              role="alert"
              className="mt-3 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-medium text-rose-200"
            >
              {gradCamError}
            </p>
          )}

          {/* Balanced metadata moved under the photo (identified view) */}
          {!isLowConfidence && (
            <div className="mt-5 space-y-4 border-t border-white/10 pt-4">
              {secondaryGuesses.length > 0 && (
                <section
                  aria-label="Other close matches"
                  className="space-y-2.5"
                >
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300/80">
                    Other Close Matches
                  </h3>
                  {secondaryGuesses.map((guess, idx) => {
                    const guessName = guess?.commonName || "Unknown";
                    const pct = toClampedPct(guess?.confidence);
                    return (
                      <div
                        key={guess?.speciesId || `${guessName}-${idx}`}
                        className="space-y-1.5"
                      >
                        <div className="flex items-baseline justify-between gap-4">
                          <span className="break-words text-xs font-medium text-slate-200">
                            {guessName}
                          </span>
                          <span className="shrink-0 text-xs font-medium tabular-nums text-slate-300">
                            {pct}%
                          </span>
                        </div>
                        <ConfidenceBar
                          label={guessName}
                          pct={pct}
                          colorClass="bg-slate-300/70"
                        />
                      </div>
                    );
                  })}
                </section>
              )}

              <dl className="grid grid-cols-1 gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300/80">
                    Regions
                  </dt>
                  <dd className="mt-1 break-words text-sm text-slate-100">
                    {regionsText}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300/80">
                    Habitat
                  </dt>
                  <dd className="mt-1 break-words text-sm text-slate-100">
                    {habitatText}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        {/* Right: Frosted Glass Info & Q&A Card */}
        <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0c1a28]/40 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/10 backdrop-blur-xl lg:col-span-5">
          {isVenomous && (
            <div className="flex items-center gap-2.5 border-b border-rose-400/30 bg-rose-600/90 px-6 py-3 text-white lg:px-7">
              <span aria-hidden="true" className="text-base leading-none">
                ⚠️
              </span>
              <span className="text-xs font-semibold uppercase tracking-[0.14em]">
                Venomous Species — Keep Safe Distance
              </span>
            </div>
          )}

          {safetyWarning && (
            <div
              role="alert"
              className="flex items-start gap-2.5 border-b border-rose-400/40 bg-rose-500/20 px-6 py-3 text-rose-100 lg:px-7"
            >
              <span
                aria-hidden="true"
                className="mt-0.5 text-base leading-none"
              >
                ⚠️
              </span>
              <p className="text-xs font-medium leading-relaxed">
                {safetyWarning.message}
              </p>
            </div>
          )}

          <div className="space-y-5 p-6 lg:p-7">
            {isLowConfidence ? (
              <>
                <header className="space-y-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/15 px-3 py-1 text-xs font-medium text-amber-300">
                    <span
                      aria-hidden="true"
                      className="h-1.5 w-1.5 rounded-full bg-amber-400"
                    />
                    Low Confidence
                  </span>
                  <h2 className="text-balance break-words text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                    Not sure — try a closer, well-lit photo
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-200">
                    {summaryText}
                  </p>
                </header>

                {primary && (
                  <section
                    aria-label="Closest guess"
                    className="space-y-2.5 border-t border-white/10 pt-4"
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <h3 className="text-xs font-semibold text-slate-200">
                        Closest Guess: {primary.commonName || commonName}
                      </h3>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-amber-300">
                        {primaryPct}% Match
                      </span>
                    </div>
                    <ConfidenceBar
                      label={primary.commonName || commonName}
                      pct={primaryPct}
                      colorClass="bg-amber-400/80"
                    />
                  </section>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {speechSupported && (
                    <button
                      type="button"
                      onClick={handleToggleEntrySpeech}
                      aria-pressed={isSpeaking}
                      className={`min-h-11 touch-manipulation rounded-full border px-4 text-xs font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929] ${
                        isSpeaking
                          ? "border-emerald-400/40 bg-emerald-400/20 text-emerald-200"
                          : "border-white/15 bg-white/[0.08] text-white hover:bg-white/15"
                      }`}
                    >
                      {isSpeaking ? "Stop" : "Speak"}
                    </button>
                  )}
                  {savedToLog && (
                    <span className="inline-flex min-h-11 items-center rounded-full border border-emerald-400/30 bg-emerald-400/15 px-3.5 text-xs font-medium text-emerald-300">
                      Saved ✓
                    </span>
                  )}
                </div>

                <dl className="border-t border-white/10 pt-4">
                  <dt className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300/80">
                    Tip
                  </dt>
                  <dd className="mt-1 break-words text-sm text-slate-200">
                    {tipText}
                  </dd>
                </dl>
              </>
            ) : (
              <>
                <header className="space-y-2">
                  <h2 className="text-balance break-words text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                    {commonName}
                  </h2>

                  <p className="break-words text-sm italic text-slate-300">
                    <span translate="no">{scientificName}</span>
                  </p>
                </header>

                {/* Top Match Confidence Bar */}
                {primary && (
                  <section
                    aria-label="Match confidence"
                    className="space-y-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between gap-4">
                        <h3 className="text-xs font-semibold text-white">
                          Top Match
                        </h3>
                        <span
                          className={`shrink-0 text-xs font-semibold tabular-nums ${safety.text}`}
                        >
                          {primaryPct}% Match
                        </span>
                      </div>
                      <ConfidenceBar
                        label={commonName}
                        pct={primaryPct}
                        colorClass={safety.bar}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {speechSupported && (
                        <button
                          type="button"
                          onClick={handleToggleEntrySpeech}
                          aria-pressed={isSpeaking}
                          className={`min-h-11 touch-manipulation rounded-full border px-4 text-xs font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929] ${
                            isSpeaking
                              ? "border-emerald-400/40 bg-emerald-400/20 text-emerald-200"
                              : "border-white/15 bg-white/[0.08] text-white hover:bg-white/15"
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              aria-hidden="true"
                              className={
                                isSpeaking
                                  ? "h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300"
                                  : "text-[11px]"
                              }
                            >
                              {isSpeaking ? "" : "🔊"}
                            </span>
                            {isSpeaking ? "Stop" : "Speak"}
                          </span>
                        </button>
                      )}
                      {savedToLog && (
                        <span className="inline-flex min-h-11 items-center rounded-full border border-emerald-400/30 bg-emerald-400/15 px-3.5 text-xs font-medium text-emerald-300">
                          Saved ✓
                        </span>
                      )}
                    </div>
                  </section>
                )}

                <p className="text-sm leading-relaxed text-slate-200">
                  {summaryText}
                </p>

                {primary?.speciesId && (
                  <FieldGuideChat
                    key={primary.speciesId}
                    speciesId={primary.speciesId}
                    commonName={commonName}
                    confidence={primary.confidence}
                  />
                )}
              </>
            )}

            <button
              type="button"
              onClick={onReset}
              disabled={disabled}
              className="min-h-11 w-full touch-manipulation rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#0a1929] transition-colors motion-reduce:transition-none hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Scan Another Photo
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}