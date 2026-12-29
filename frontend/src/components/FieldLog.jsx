import { useEffect, useState } from "react";
import {
  TOTAL_SPECIES_COUNT,
  formatRelativeTime,
  getDiscoveredCount,
} from "../utils/fieldLog";

const FILTER_OPTIONS = ["All", "Harmless", "Caution", "Venomous"];

const BADGE_CLASSES = {
  Harmless: "bg-emerald-400/15 text-emerald-300 border border-emerald-400/30",
  Caution: "bg-amber-400/15 text-amber-300 border border-amber-400/30",
  Venomous: "bg-rose-500/15 text-rose-300 border border-rose-500/30",
};

export default function FieldLog({
  isOpen,
  entries,
  onClose,
  onRemove,
  onClear,
}) {
  const [filter, setFilter] = useState("All");
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const discovered = getDiscoveredCount(entries);
  const pct = Math.max(
    0,
    Math.min(100, (discovered / TOTAL_SPECIES_COUNT) * 100)
  );

  const filteredEntries =
    filter === "All"
      ? entries
      : entries.filter((item) => item?.safetyRating === filter);

  const handleConfirmClear = () => {
    onClear();
    setConfirmClear(false);
    setFilter("All");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="BioDex Field Log"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="Close Field Log"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />

      {/* Denser Frosted Drawer Panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#0a1624]/80 text-white shadow-[0_12px_48px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
              Saved Sightings
            </p>
            <h2 className="text-lg font-semibold tracking-tight text-white">
              Field Log
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-11 min-w-11 touch-manipulation rounded-full border border-white/15 bg-white/10 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e1a28]"
            aria-label="Close Field Log drawer"
          >
            Close
          </button>
        </header>

        {/* Progress & Filters */}
        <div className="space-y-4 border-b border-white/10 px-5 py-4">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold text-white">
                {discovered} / {TOTAL_SPECIES_COUNT} Indian Species Discovered
              </span>
              <span className="tabular-nums text-emerald-300">
                {Math.round(pct)}%
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-white/10"
              role="meter"
              aria-label="Species discovered progress"
              aria-valuenow={discovered}
              aria-valuemin={0}
              aria-valuemax={TOTAL_SPECIES_COUNT}
              aria-valuetext={`${discovered} of ${TOTAL_SPECIES_COUNT} species discovered`}
            >
              <div
                className="h-full w-full origin-left rounded-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-transform duration-500 ease-out motion-reduce:transition-none"
                style={{ transform: `scaleX(${pct / 100})` }}
              />
            </div>
          </div>

          <div
            className="flex flex-wrap gap-1.5"
            role="group"
            aria-label="Filter sightings by safety rating"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = filter === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(option)}
                  className={`min-h-10 touch-manipulation rounded-full border px-3.5 text-xs font-medium transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e1a28] ${
                    active
                      ? "border-white/30 bg-white/20 text-white"
                      : "border-white/10 bg-white/[0.05] text-slate-300 hover:border-white/25 hover:text-white"
                  }`}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </div>

        {/* Sightings List */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-center">
              <p className="text-sm font-medium text-white">
                {entries.length === 0
                  ? "No sightings logged yet"
                  : `No ${filter} sightings`}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {entries.length === 0
                  ? "Upload a live insect photo to save your first sighting. Mock previews are not logged."
                  : "Try selecting another safety filter above."}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {filteredEntries.map((item) => {
                const badgeClass =
                  BADGE_CLASSES[item.safetyRating] || BADGE_CLASSES.Caution;
                const confidencePct = Math.max(
                  0,
                  Math.min(100, Math.round((Number(item.confidence) || 0) * 100))
                );
                return (
                  <li
                    key={item.id}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3"
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/30">
                      {item.thumbnail ? (
                        <img
                          src={item.thumbnail}
                          alt={item.commonName || "Logged insect"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[10px] font-medium uppercase tracking-wider text-slate-400">
                          No img
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-white">
                          {item.commonName || "Unknown Species"}
                        </p>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}
                        >
                          {item.safetyRating || "Caution"}
                        </span>
                      </div>

                      {item.scientificName && (
                        <p className="truncate text-xs italic text-slate-400">
                          <span translate="no">{item.scientificName}</span>
                        </p>
                      )}

                      <p className="flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-slate-400">
                        <span>{confidencePct}% match</span>
                        {item.status === "low_confidence" && (
                          <span className="font-medium text-amber-300">
                            Low conf.
                          </span>
                        )}
                        <span>{formatRelativeTime(item.timestamp)}</span>
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemove(item.id)}
                      aria-label={`Delete ${item.commonName || "sighting"}`}
                      className="min-h-11 min-w-11 shrink-0 touch-manipulation rounded-full border border-white/15 bg-white/[0.06] px-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-rose-400/40 hover:bg-rose-500/20 hover:text-rose-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e1a28]"
                    >
                      Del
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer Actions */}
        {entries.length > 0 && (
          <footer className="border-t border-white/10 px-5 py-3.5">
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-11 w-full touch-manipulation rounded-full border border-rose-500/35 bg-rose-500/10 px-4 text-sm font-medium text-rose-200 transition-colors hover:bg-rose-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e1a28]"
              >
                Clear All Sightings
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmClear}
                  className="min-h-11 flex-1 touch-manipulation rounded-full bg-rose-600 px-4 text-sm font-medium text-white transition-colors hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e1a28]"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-11 flex-1 touch-manipulation rounded-full border border-white/15 bg-white/10 px-4 text-sm font-medium text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0e1a28]"
                >
                  Cancel
                </button>
              </div>
            )}
          </footer>
        )}
      </aside>
    </div>
  );
}
