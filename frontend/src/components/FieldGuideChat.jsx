import { useState } from "react";
import { askFieldGuide } from "../api";
import { useSpeech } from "../hooks/useSpeech";

const QUICK_PROMPTS = [
  { label: "Danger?", query: "Is it dangerous?" },
  { label: "ID traits", query: "How do I recognize it?" },
  { label: "Habitat", query: "Where does it live?" },
  { label: "Look-alikes", query: "Any look-alikes?" },
];

function renderInlineMarkdown(text) {
  if (typeof text !== "string" || !text) return text;
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-100">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
}

export default function FieldGuideChat({ speciesId, commonName, confidence }) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [response, setResponse] = useState(null);
  const { isSupported, isSpeaking, speak, stop } = useSpeech();

  const submitQuestion = async (rawText) => {
    const trimmed = rawText.trim();
    if (!trimmed || loading || !speciesId) return;

    stop();
    setQuestion(trimmed);
    setLoading(true);
    setError("");

    try {
      const data = await askFieldGuide(speciesId, trimmed, confidence);
      setResponse(data);
    } catch (err) {
      setResponse(null);
      setError(err?.message || "Could not load an answer right now.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    submitQuestion(question);
  };

  const isGemini = response?.source === "gemini";

  const handleToggleSpeech = () => {
    if (isSpeaking) {
      stop();
      return;
    }
    if (!response?.answer) return;
    const parts = [response.answer];
    if (response.safety_reminder) parts.push(response.safety_reminder);
    speak(parts.join(" "));
  };

  return (
    <section
      aria-label={`Ask about ${commonName || "this species"}`}
      className="space-y-3 border-t border-white/10 pt-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300">
          Ask Field Guide
        </h3>
        {response && (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              isGemini
                ? "border border-emerald-400/30 bg-emerald-400/15 text-emerald-300"
                : "border border-white/15 bg-white/10 text-slate-300"
            }`}
          >
            {isGemini ? "Verified DB + Gemini" : "Offline DB Fallback"}
          </span>
        )}
      </div>

      {/* Quick-tap prompt chips (no nested backdrop-blur) */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            disabled={loading}
            onClick={() => submitQuestion(chip.query)}
            className="min-h-10 touch-manipulation rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors motion-reduce:transition-none hover:border-white/25 hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0a1929] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Custom question input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={300}
          disabled={loading}
          placeholder={`Ask about ${commonName || "this insect"}…`}
          aria-label="Ask a custom question about this species"
          className="min-h-11 min-w-0 flex-1 rounded-full border border-white/15 bg-black/25 px-4 text-sm text-white placeholder:text-slate-400 focus-visible:border-white/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 disabled:cursor-not-allowed disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="min-h-11 shrink-0 touch-manipulation rounded-full border border-white/20 bg-white/15 px-5 text-sm font-medium text-white transition-colors motion-reduce:transition-none hover:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1d2c] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? "Asking…" : "Ask"}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2 text-xs font-medium text-rose-200"
        >
          {error}
        </p>
      )}

      {loading && (
        <div
          aria-busy="true"
          className="animate-pulse space-y-2 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 motion-reduce:animate-none"
        >
          <div className="h-3 w-full rounded bg-white/10" />
          <div className="h-3 w-4/5 rounded bg-white/10" />
        </div>
      )}

      {response && !loading && (
        <div
          aria-live="polite"
          className="space-y-2 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 text-sm text-slate-200"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="leading-relaxed">
              {renderInlineMarkdown(response.answer)}
            </p>
            {isSupported && (
              <button
                type="button"
                onClick={handleToggleSpeech}
                aria-pressed={isSpeaking}
                aria-label={
                  isSpeaking ? "Stop reading answer" : "Listen to answer"
                }
                className={`min-h-10 shrink-0 touch-manipulation rounded-full border px-3 text-[11px] font-semibold transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0f1d2c] ${
                  isSpeaking
                    ? "border-emerald-400/40 bg-emerald-400/20 text-emerald-200"
                    : "border-white/15 bg-white/10 text-white hover:bg-white/15"
                }`}
              >
                {isSpeaking ? "Stop" : "Listen"}
              </button>
            )}
          </div>
          {response.safety_reminder && (
            <p className="text-xs font-medium text-amber-300">
              {response.safety_reminder}
            </p>
          )}
          {response.disclaimer && (
            <p className="text-[11px] text-slate-400">{response.disclaimer}</p>
          )}
        </div>
      )}
    </section>
  );
}
