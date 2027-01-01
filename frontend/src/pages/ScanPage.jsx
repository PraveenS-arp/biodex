import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { identifySpecies } from "../api";
import ScannerUpload from "../components/ScannerUpload";
import PokedexCard from "../components/PokedexCard";
import { addSighting, compressThumbnail } from "../utils/fieldLog";
import {
  mockCaution,
  mockHarmless,
  mockLowConfidence,
  mockVenomous,
} from "../mockData";

const DEV_PRESETS = [
  { key: "harmless", label: "Harmless", data: mockHarmless },
  { key: "caution", label: "Caution", data: mockCaution },
  { key: "venomous", label: "Venomous", data: mockVenomous },
  { key: "low_confidence", label: "Low Conf.", data: mockLowConfidence },
  { key: "error", label: "Error", data: null },
];

function isDevModeEnabled() {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("dev") === "1";
}

function LoadingSkeleton() {
  return (
    <div
      className="mx-auto w-full max-w-7xl animate-pulse motion-reduce:animate-none"
      aria-busy="true"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        <div className="rounded-2xl border border-white/15 bg-[#0c1a28]/40 p-4 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/10 backdrop-blur-xl sm:p-5 lg:col-span-7">
          <div className="aspect-[4/3] w-full rounded-xl bg-white/10" />
          <div className="mt-4 flex flex-col items-center gap-2.5">
            <div className="h-10 w-36 rounded-full bg-white/10" />
            <div className="h-3 w-28 rounded bg-white/10" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
            <div className="h-10 rounded bg-white/10" />
            <div className="h-10 rounded bg-white/10" />
          </div>
        </div>

        <div className="rounded-2xl border border-white/15 bg-[#0c1a28]/40 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/10 backdrop-blur-xl lg:col-span-5 lg:p-7">
          <div className="space-y-5">
            <div className="space-y-3">
              <div className="h-6 w-24 rounded-full bg-white/10" />
              <div className="h-8 w-3/4 rounded bg-white/10" />
              <div className="h-4 w-1/2 rounded bg-white/10" />
            </div>
            <div className="space-y-2">
              <div className="h-3 w-full rounded bg-white/10" />
              <div className="h-2 w-full rounded-full bg-white/10" />
            </div>
            <div className="space-y-2">
              <div className="h-3.5 w-full rounded bg-white/10" />
              <div className="h-3.5 w-5/6 rounded bg-white/10" />
            </div>
            <div className="min-h-11 w-full rounded-full bg-white/10" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ScanPage() {
  const showDevBar = isDevModeEnabled();
  const outlet = useOutletContext() || {};
  const setFieldLog = outlet.setFieldLog;

  const [previewUrl, setPreviewUrl] = useState(null);
  const [sourceFile, setSourceFile] = useState(null);
  const [preset, setPreset] = useState("harmless");
  const [useMockMode, setUseMockMode] = useState(false);
  // State machine: "idle" | "loading" | "identified" | "low_confidence" | "error"
  const [status, setStatus] = useState("idle");
  const [result, setResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [liveMessage, setLiveMessage] = useState("");
  const [savedToLog, setSavedToLog] = useState(false);

  const scanTimerRef = useRef(null);
  const requestIdRef = useRef(0);
  const lastFileRef = useRef(null);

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
    setSavedToLog(false);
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
      setFieldLog?.(updated);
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
      setSavedToLog(false);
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

  const handleRequestGradCam = async () => {
    if (!sourceFile || useMockMode) return null;
    const data = await identifySpecies(sourceFile, { includeGradCam: true });
    return data?.gradCamImage || null;
  };

  return (
    <>
      {showDevBar && (
        <div
          role="group"
          aria-label="Dev mode preset selector"
          className="no-scrollbar mt-4 flex w-full flex-nowrap items-center justify-center gap-1 overflow-x-auto whitespace-nowrap rounded-full border border-white/15 bg-[#0c1a28]/45 p-1 backdrop-blur-xl sm:mx-auto sm:w-auto"
        >
          <button
            type="button"
            aria-pressed={!useMockMode}
            disabled={status === "loading"}
            onClick={() => setUseMockMode(false)}
            className={`min-h-10 shrink-0 touch-manipulation rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 disabled:cursor-not-allowed disabled:opacity-50 ${
              !useMockMode
                ? "bg-emerald-400/25 text-emerald-200 ring-1 ring-inset ring-emerald-400/40"
                : "text-slate-300 hover:bg-white/10 hover:text-white"
            }`}
          >
            Live API
          </button>
          <span
            aria-hidden="true"
            className="mx-0.5 h-4 w-px shrink-0 bg-white/15"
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
                className={`min-h-10 shrink-0 touch-manipulation rounded-full px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 disabled:cursor-not-allowed disabled:opacity-50 ${
                  isActive
                    ? "bg-white/20 text-white ring-1 ring-inset ring-white/25"
                    : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Dedicated Live Region */}
      <p className="sr-only" aria-live="polite">
        {liveMessage}
      </p>

      <main
        className={`flex flex-1 flex-col ${
          status === "idle" || status === "error"
            ? "justify-center py-8"
            : "pt-6 lg:pt-8"
        }`}
      >
        {status === "idle" && (
          <section className="mx-auto w-full max-w-xl rounded-3xl border border-white/15 bg-[#0c1a28]/40 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/10 backdrop-blur-xl sm:p-8">
            <div className="mb-6 space-y-2 text-center">
              <h1 className="text-balance text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Identify Insects in Seconds
              </h1>
              <p className="text-sm text-slate-300">
                Instant safety status, AI focus heatmaps, and grounded Indian
                field-guide notes.
              </p>
            </div>
            <ScannerUpload
              inputId="biodex-scanner-input"
              onFileSelect={handleFileSelect}
              disabled={false}
            />
          </section>
        )}

        {status === "loading" && <LoadingSkeleton />}

        {(status === "identified" || status === "low_confidence") && result && (
          <PokedexCard
            key={
              previewUrl ||
              `${preset}-${result.topPredictions?.[0]?.speciesId || "none"}`
            }
            result={result}
            imageUrl={previewUrl}
            onReset={handleReset}
            onRequestGradCam={
              !useMockMode && sourceFile ? handleRequestGradCam : undefined
            }
            savedToLog={!useMockMode && savedToLog}
          />
        )}

        {status === "error" && (
          <section
            role="alert"
            className="mx-auto w-full max-w-lg rounded-2xl border border-rose-500/35 bg-[#0c1a28]/60 p-6 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/10 backdrop-blur-xl sm:p-8"
          >
            <div className="flex items-center gap-2 text-rose-300">
              <span aria-hidden="true" className="text-base leading-none">
                ⚠️
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em]">
                Scan Error
              </span>
            </div>

            <h2 className="mt-2 text-xl font-semibold tracking-tight text-white">
              Identification Failed
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
              {errorMessage ||
                "Something went wrong while scanning this photo."}
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleRetry}
                className="min-h-11 flex-1 touch-manipulation rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-[#0a1929] transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929] disabled:cursor-not-allowed disabled:opacity-50"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="min-h-11 flex-1 touch-manipulation rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929] disabled:cursor-not-allowed disabled:opacity-50"
              >
                New Photo
              </button>
            </div>
          </section>
        )}
      </main>
    </>
  );
}
