import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import FieldLog from "./FieldLog";
import {
  TOTAL_SPECIES_COUNT,
  clearFieldLog,
  getDiscoveredCount,
  getFieldLog,
  removeSighting,
} from "../utils/fieldLog";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

const WAKEUP_TIMEOUT_MS = 65_000;

export default function Layout() {
  const [fieldLog, setFieldLog] = useState(() => getFieldLog());
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [backendStatus, setBackendStatus] = useState("waking"); // "waking" | "ready" | "idle"

  // Fire non-blocking Render wake-up ping once at the layout level so
  // navigating from / -> /scan does not abort the request.
  useEffect(() => {
    const controller = new AbortController();
    const timerId = window.setTimeout(() => controller.abort(), WAKEUP_TIMEOUT_MS);

    fetch(`${API_BASE_URL}/health`, {
      method: "GET",
      signal: controller.signal,
    })
      .then((res) => {
        if (res.ok) {
          setBackendStatus("ready");
        } else {
          setBackendStatus("idle");
        }
      })
      .catch(() => {
        setBackendStatus("idle");
      })
      .finally(() => {
        window.clearTimeout(timerId);
      });

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, []);

  const handleRemoveSighting = (id) => {
    setFieldLog(removeSighting(id));
  };

  const handleClearFieldLog = () => {
    setFieldLog(clearFieldLog());
  };

  const discoveredCount = getDiscoveredCount(fieldLog);

  const navLinkClass = ({ isActive }) =>
    `min-h-10 inline-flex items-center touch-manipulation rounded-full px-3.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929] ${
      isActive
        ? "border border-white/20 bg-white/15 text-white"
        : "border border-transparent text-slate-300 hover:bg-white/[0.08] hover:text-white"
    }`;

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip text-white">
      {/* Persistent misty rainforest background (never flashes white on route change) */}
      <img
        src="/bg-rainforest.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 h-full w-full scale-105 object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#07111d]/55 via-[#0a1929]/45 to-[#06101b]/75"
      />

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 pb-10 pt-4 sm:px-6 sm:pt-6 lg:px-8">
        {/* Shared Frosted Navbar */}
        <header className="rounded-2xl border border-white/15 bg-[#0c1a28]/40 px-3 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.45)] ring-1 ring-inset ring-white/10 backdrop-blur-xl sm:px-4">
          <nav
            aria-label="Primary"
            className="flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 sm:gap-4">
              <Link
                to="/"
                className="flex items-center gap-2 rounded-xl px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929]"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/15 text-emerald-300">
                  <svg
                    className="h-4.5 w-4.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 6c-2.5-3-7-2.5-7 1.5 0 2.5 2 4.5 5 5.5-2.5 1-3.5 3-2.5 5s3.5 1.5 4.5-1c1 2.5 3.5 3 4.5 1s0-4-2.5-5c3-1 5-3 5-5.5 0-4-4.5-4.5-7-1.5Z" />
                  </svg>
                </span>
                <span className="text-sm font-semibold tracking-[0.2em] text-white">
                  BIODEX
                </span>
              </Link>

              <div className="flex items-center gap-1 rounded-full border border-white/10 bg-black/20 p-1">
                <NavLink to="/" end className={navLinkClass}>
                  Home
                </NavLink>
                <NavLink to="/scan" className={navLinkClass}>
                  Scan
                </NavLink>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsLogOpen(true)}
              className="min-h-10 shrink-0 touch-manipulation rounded-full border border-emerald-400/30 bg-emerald-400/15 px-3.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-400/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929] sm:min-h-11 sm:px-4"
            >
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                />
                Log ({discoveredCount}/{TOTAL_SPECIES_COUNT})
              </span>
            </button>
          </nav>
        </header>

        <Outlet context={{ setFieldLog, backendStatus }} />

        <FieldLog
          isOpen={isLogOpen}
          entries={fieldLog}
          onClose={() => setIsLogOpen(false)}
          onRemove={handleRemoveSighting}
          onClear={handleClearFieldLog}
        />
      </div>
    </div>
  );
}
