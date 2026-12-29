import { useEffect, useRef, useState } from "react";
import { identifySpecies } from "./api";
import ScannerUpload from "./components/ScannerUpload";
import PokedexCard from "./components/PokedexCard";
import FieldLog from "./components/FieldLog";
import {
  TOTAL_SPECIES_COUNT,
  addSighting,
  clearFieldLog,
  compressThumbnail,
  getDiscoveredCount,
  getFieldLog,
  removeSighting,
} from "./utils/fieldLog";
import {
  mockCaution,
  mockHarmless,
  mockLowConfidence,
  mockVenomous,
} from "./mockData";

const DEV_PRESETS = [
  { key: "harmless", label: "Harmless", data: mockHarmless },
  { key: "caution", label: "Caution", data: mockCaution },
  { key: "venomous", label: "Venomous", data: mockVenomous },
  { key: "low_confidence", label: "Low Conf.", data: mockLowConfidence },
  { key: "error", label: "Error", data: null },
];

const HERO_CARDS = [
  {
    key: "harmless",
    title: "Plain Tiger",
    subtitle: "Harmless",
    badge: "bg-emerald-500",
    bg: "from-[#2d4a44] to-[#1d312d]",
    iconPath:
      "M12 6c-2.5-3-7-2.5-7 1.5 0 2.5 2 4.5 5 5.5-2.5 1-3.5 3-2.5 5s3.5 1.5 4.5-1c1 2.5 3.5 3 4.5 1s0-4-2.5-5c3-1 5-3 5-5.5 0-4-4.5-4.5-7-1.5Z",
  },
  {
    key: "caution",
    title: "Honey Bee",
    subtitle: "Caution",
    badge: "bg-amber-500",
    bg: "from-[#5c4a2b] to-[#342a18]",
    iconPath:
      "M12 4v16M8 8c-2.5 0-4 1.5-4 3.5S6 14 8.5 13M16 8c2.5 0 4 1.5 4 3.5S18 14 15.5 13M8 10.5h8M8 14h8",
  },
  {
    key: "venomous",
    title: "Banded Hornet",
    subtitle: "Venomous",
    badge: "bg-red-500",
    bg: "from-[#5a2b2b] to-[#321717]",
    iconPath:
      "M12 4v16M9 7l3-2 3 2M7 10c-2 0-3 1.5-3 3s2 2.5 4 2M17 10c2 0 3 1.5 3 3s-2 2.5-4 2M9 12h6M9.5 15.5h5",
  },
];

function LoadingSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-7xl animate-pulse motion-reduce:animate-none"
      aria-busy="true"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
        <div className="space-y-2.5 lg:col-span-7">
          <div className="aspect-[4/3] w-full rounded-2xl bg-slate-200/80" />
          <div className="flex justify-between px-1">
            <div className="h-3 w-28 rounded bg-slate-200/80" />
            <div className="h-3 w-24 rounded bg-slate-200/80" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-900/5 bg-white p-6 shadow-sm lg:col-span-5 lg:p-8">
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="h-6 w-24 rounded-full bg-slate-200/80" />
              <div className="h-8 w-3/4 rounded bg-slate-200/80" />
              <div className="h-4 w-1/2 rounded bg-slate-200/80" />
            </div>

            <div className="space-y-2">
              <div className="h-3.5 w-full rounded bg-slate-200/80" />
              <div className="h-3.5 w-5/6 rounded bg-slate-200/80" />
            </div>

            <div className="space-y-4 border-t border-slate-100 pt-5">
              <div className="h-3 w-24 rounded bg-slate-200/80" />
              <div className="space-y-2">
                <div className="h-3.5 w-full rounded bg-slate-200/80" />
                <div className="h-2 w-full rounded-full bg-slate-200/80" />
              </div>
              <div className="space-y-2">
                <div className="h-3 w-4/5 rounded bg-slate-200/80" />
                <div className="h-2 w-full rounded-full bg-slate-200/80" />
              </div>
            </div>

            <div className="min-h-11 w-full rounded-full bg-slate-200/80" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [sourceFile, setSourceFile] = useState(null);
  const [preset, setPreset] = useState("harmless");
  const [useMockMode, setUseMockMode] = useState(false);
  // State machine: "idle" | "loading" | "identified" | "low_confidence" | "error"
  const [status, setStatus] = useState("idle");
  const [result, setResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [liveMessage, setLiveMessage] = useState("");
  const [fieldLog, setFieldLog] = useState(() => getFieldLog());
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [savedToLog, setSavedToLog] = useState(false);

  const scanTimerRef = useRef(null);
  const requestIdRef = useRef(0);
  const lastFileRef = useRef(null);
  const dockRef = useRef(null);

  useEffect(() => {
    if (!previewUrl) return;
    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    return () => {
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    };
  }, []);

  const applyResult = (data) => {
    setResult(data);
    if (data.status === "low_confidence") {
      setStatus("low_confidence");
      setLiveMessage("Low confidence result");
    } else {
      setStatus("identified");
      const commonName =
        data.topPredictions?.[0]?.commonName ||
        data.details?.commonName ||
        "Unknown species";
      setLiveMessage(`Scan complete: ${commonName}`);
    }
  };

  const runMockScan = (nextPreset = preset) => {
    if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    const reqId = ++requestIdRef.current;

    setStatus("loading");
    setErrorMessage("");
    setLiveMessage("Scanning…");

    scanTimerRef.current = setTimeout(() => {
      if (reqId !== requestIdRef.current) return;
      const selected = DEV_PRESETS.find((item) => item.key === nextPreset);
      if (!selected || !selected.data) {
        const message = "Unable to identify this photo. Please try again.";
        setResult(null);
        setErrorMessage(message);
        setStatus("error");
        setLiveMessage(message);
        return;
      }

      applyResult(selected.data);
    }, 650);
  };

  const runLiveScan = async (file) => {
    if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    const reqId = ++requestIdRef.current;

    setStatus("loading");
    setErrorMessage("");
    setSavedToLog(false);
    setLiveMessage("Scanning…");

    try {
      const data = await identifySpecies(file);
      if (reqId !== requestIdRef.current) return;
      applyResult(data);

      // Only persist real live scans (never mock presets)
      const primary = data.topPredictions?.[0];
      const details = data.details || {};
      const thumbnail = await compressThumbnail(file, 120, 0.6);
      if (reqId !== requestIdRef.current) return;
      const updated = addSighting({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        speciesId: primary?.speciesId || "",
        commonName:
          details.commonName || primary?.commonName || "Unknown Species",
        scientificName: details.scientificName || "",
        safetyRating: details.safety || "Caution",
        confidence: Number(primary?.confidence) || 0,
        status: data.status || "identified",
        timestamp: Date.now(),
        thumbnail,
      });
      setFieldLog(updated);
      setSavedToLog(true);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      const message =
        err instanceof Error && err.message
          ? err.message
          : "Unable to identify this photo. Please try again.";
      setResult(null);
      setErrorMessage(message);
      setStatus("error");
      setLiveMessage(message);
    }
  };

  const handleFileSelect = (file) => {
    if (!file) {
      requestIdRef.current += 1;
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
      lastFileRef.current = null;
      setSourceFile(null);
      setPreviewUrl(null);
      setResult(null);
      setErrorMessage("");
      setStatus("idle");
      setLiveMessage("");
      return;
    }
    lastFileRef.current = file;
    setSourceFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    if (useMockMode) {
      runMockScan(preset);
    } else {
      runLiveScan(file);
    }
  };

  const handlePresetChange = (key) => {
    setUseMockMode(true);
    setPreset(key);
    runMockScan(key);
  };

  const handleRetry = () => {
    if (useMockMode || !lastFileRef.current) {
      runMockScan(preset);
    } else {
      runLiveScan(lastFileRef.current);
    }
  };

  const handleReset = () => {
    requestIdRef.current += 1;
    if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    lastFileRef.current = null;
    setSourceFile(null);
    setPreviewUrl(null);
    setResult(null);
    setErrorMessage("");
    setStatus("idle");
    setSavedToLog(false);
    setLiveMessage("");
  };

  const handleRemoveSighting = (id) => {
    setFieldLog(removeSighting(id));
  };

  const handleClearFieldLog = () => {
    setFieldLog(clearFieldLog());
  };

  const discoveredCount = getDiscoveredCount(fieldLog);

  const handleRequestGradCam = async () => {
    if (!sourceFile || useMockMode) return null;
    const data = await identifySpecies(sourceFile, { includeGradCam: true });
    return data?.gradCamImage || null;
  };

  const handleScrollToScanner = () => {
    dockRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    const fileInput = document.getElementById("biodex-scanner-input");
    if (fileInput && status === "idle") {
      setTimeout(() => fileInput.click(), 220);
    }
  };

  const statusPillText = {
    idle: "READY",
    loading: "SCANNING…",
    identified: "IDENTIFIED",
    low_confidence: "LOW CONF.",
    error: "ERROR",
  }[status];

  const activeCardIndex = Math.max(
    1,
    HERO_CARDS.findIndex((c) => c.key === preset) + 1
  );

  return (
    <div className="min-h-screen bg-[#F4F5F6] text-[#14171A]">
      {/* Atmospheric Hero Band */}
      <header className="relative overflow-hidden bg-gradient-to-br from-[#4B6373] via-[#3E5260] to-[#2B3B47] pb-16 pt-5 text-white lg:pb-20">
        {/* Subtle dark overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[#101820]/30"
        />

        {/* Giant translucent background wordmark */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-14 select-none overflow-hidden text-center text-[clamp(4.5rem,18vw,14rem)] font-bold leading-none tracking-tight text-white/15 lg:top-12"
        >
          BIODEX
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Top Navigation Bar */}
          <nav
            aria-label="Primary"
            className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
          >
            <div className="flex items-center justify-between md:justify-start">
              <span className="flex items-center gap-2 text-sm font-semibold tracking-[0.2em] text-white">
                <span
                  aria-hidden="true"
                  className="inline-block h-2.5 w-2.5 rounded-sm bg-white"
                />
                BIODEX
              </span>

              <div className="flex items-center gap-2 md:hidden">
                <button
                  type="button"
                  onClick={() => setIsLogOpen(true)}
                  className="min-h-11 touch-manipulation rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#3E5260]"
                >
                  Log ({discoveredCount}/{TOTAL_SPECIES_COUNT})
                </button>
                <span className="inline-flex items-center rounded-full bg-white px-3 py-1 text-[11px] font-semibold tracking-[0.12em] text-[#14171A]">
                  {statusPillText}
                </span>
              </div>
            </div>

            {/* Single-line horizontal mode & dev preset pill bar */}
            <div
              role="group"
              aria-label="Live API and dev mode preset selector"
              className="flex flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap rounded-full bg-white/15 p-1 backdrop-blur-md"
            >
              <button
                type="button"
                aria-pressed={!useMockMode}
                disabled={status === "loading"}
                onClick={() => setUseMockMode(false)}
                className={`min-h-11 shrink-0 touch-manipulation rounded-full px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#3E5260] disabled:cursor-not-allowed disabled:opacity-50 ${
                  !useMockMode
                    ? "bg-emerald-500 text-white shadow-sm"
                    : "text-white/90 hover:bg-white/10 hover:text-white"
                }`}
              >
                Live API
              </button>
              <span
                aria-hidden="true"
                className="mx-0.5 h-5 w-px shrink-0 bg-white/25"
              />
              {DEV_PRESETS.map((item) => {
                const isActive = useMockMode && preset === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={isActive}
                    disabled={status === "loading"}
                    onClick={() => handlePresetChange(item.key)}
                    className={`min-h-11 shrink-0 touch-manipulation rounded-full px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#3E5260] disabled:cursor-not-allowed disabled:opacity-50 ${
                      isActive
                        ? "bg-white text-[#14171A] shadow-sm"
                        : "text-white/90 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center gap-2 md:flex">
              <button
                type="button"
                onClick={() => setIsLogOpen(true)}
                className="min-h-11 touch-manipulation rounded-full bg-white/15 px-4 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#3E5260]"
              >
                Field Log ({discoveredCount}/{TOTAL_SPECIES_COUNT})
              </button>
              <span className="inline-flex items-center rounded-full bg-white px-3.5 py-1.5 text-[11px] font-semibold tracking-[0.12em] text-[#14171A]">
                {statusPillText}
              </span>
            </div>
          </nav>

          {/* Hero Foreground Grid */}
          <div className="mt-10 grid grid-cols-1 items-end gap-8 lg:mt-14 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-6">
              <h1 className="max-w-lg text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
                Identify Wildlife in Seconds
              </h1>
              <p className="max-w-md text-sm leading-relaxed text-white/80 sm:text-base">
                Snap or upload a photo of an insect for instant species
                recognition and safety guidance.
              </p>
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleScrollToScanner}
                  disabled={status === "loading"}
                  className="min-h-11 touch-manipulation rounded-full bg-white px-6 py-2.5 text-sm font-medium text-[#14171A] shadow-sm transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#3E5260] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Scan Specimen
                </button>
              </div>
            </div>

            {/* Desktop Preview Strip */}
            <div className="hidden lg:col-span-6 lg:block">
              <div className="grid grid-cols-3 gap-3">
                {HERO_CARDS.map((card) => {
                  const active = preset === card.key;
                  return (
                    <button
                      key={card.key}
                      type="button"
                      onClick={() => handlePresetChange(card.key)}
                      disabled={status === "loading"}
                      className={`group relative overflow-hidden rounded-xl border bg-gradient-to-br p-3.5 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#3E5260] disabled:cursor-not-allowed disabled:opacity-60 ${card.bg} ${
                        active
                          ? "border-white/70 ring-1 ring-white/40"
                          : "border-white/20 hover:border-white/45"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 rounded-full ${card.badge}`}
                        />
                        <svg
                          className="h-5 w-5 text-white/75 transition-transform group-hover:scale-105 motion-reduce:transition-none"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.6}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d={card.iconPath} />
                        </svg>
                      </div>
                      <p className="mt-5 text-sm font-medium text-white">
                        {card.title}
                      </p>
                      <p className="text-[11px] uppercase tracking-[0.12em] text-white/70">
                        {card.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-3 flex items-center justify-end gap-3 text-xs tabular-nums text-white/75">
                <span className="font-medium text-white">
                  {String(activeCardIndex).padStart(2, "0")}
                </span>
                <span aria-hidden="true" className="h-px w-10 bg-white/30" />
                <span>03</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Floating White Action Dock */}
      <div
        ref={dockRef}
        className="relative z-10 mx-auto -mt-8 max-w-7xl px-4 sm:px-6 lg:px-8"
      >
        <div className="rounded-2xl border border-slate-900/5 bg-white p-3 shadow-[0_8px_30px_rgba(16,24,32,0.08)] sm:p-4">
          <ScannerUpload
            inputId="biodex-scanner-input"
            onFileSelect={handleFileSelect}
            disabled={status === "loading"}
          />
        </div>
      </div>

      {/* Dedicated Live Region */}
      <p className="sr-only" aria-live="polite">
        {liveMessage}
      </p>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-12">
        {status === "idle" && (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-900/5 bg-white p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Step 01
              </p>
              <h2 className="mt-2 text-base font-semibold text-[#14171A]">
                Capture clearly
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Frame the subject in good daylight with its markings visible.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-900/5 bg-white p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Step 02
              </p>
              <h2 className="mt-2 text-base font-semibold text-[#14171A]">
                Review safety first
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Instant Harmless, Caution, or Venomous guidance before you get
                close.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-900/5 bg-white p-6">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                Step 03
              </p>
              <h2 className="mt-2 text-base font-semibold text-[#14171A]">
                Compare top matches
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Inspect confidence bars, regions, habitat, and field summary.
              </p>
            </div>
          </section>
        )}

        {status === "loading" && <LoadingSkeleton />}

        {(status === "identified" || status === "low_confidence") && result && (
          <PokedexCard
            key={previewUrl || `${preset}-${result.topPredictions?.[0]?.speciesId || "none"}`}
            result={result}
            imageUrl={previewUrl}
            onReset={handleReset}
            onRequestGradCam={
              !useMockMode && sourceFile ? handleRequestGradCam : undefined
            }
            savedToLog={!useMockMode && savedToLog}
          />
        )}

        <FieldLog
          isOpen={isLogOpen}
          entries={fieldLog}
          onClose={() => setIsLogOpen(false)}
          onRemove={handleRemoveSighting}
          onClear={handleClearFieldLog}
        />

        {status === "error" && (
          <section
            role="alert"
            className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-6 shadow-sm sm:p-8"
          >
            <div className="flex items-center gap-2 text-red-700">
              <span aria-hidden="true" className="text-base leading-none">
                ⚠️
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em]">
                Scan Error
              </span>
            </div>

            <h2 className="mt-2 text-xl font-semibold tracking-tight text-[#14171A]">
              Identification Failed
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {errorMessage ||
                "Something went wrong while scanning this photo."}
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleRetry}
                className="min-h-11 flex-1 touch-manipulation rounded-full bg-[#14171A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#262B30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14171A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="min-h-11 flex-1 touch-manipulation rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-[#14171A] transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14171A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                New Photo
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
