import { useState } from "react";
import { askFieldGuide } from "../api";
import { useSpeech } from "../hooks/useSpeech";

const QUICK_PROMPTS = [
  "Is it dangerous?",
  "How do I recognize it?",
  "Where does it live?",
  "Any look-alikes?",
];

function renderInlineMarkdown(text) {
  if (typeof text !== "string" || !text) return text;
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#14171A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic">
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
      className="space-y-3 border-t border-slate-100 pt-5"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          Ask Field Guide
        </h3>
        {response && (
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
              isGemini
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20"
                : "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-300/70"
            }`}
          >
            {isGemini ? "Verified DB + Gemini" : "Offline DB Fallback"}
          </span>
        )}
      </div>

      {/* Quick-tap prompt chips */}
      <div className="flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((chip) => (
          <button
            key={chip}
            type="button"
            disabled={loading}
            onClick={() => submitQuestion(chip)}
            className="min-h-9 touch-manipulation rounded-full border border-slate-200 bg-[#F4F5F6] px-3 py-1.5 text-xs font-medium text-[#14171A] transition-colors hover:border-slate-400 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14171A] focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {chip}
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
          className="min-h-11 min-w-0 flex-1 rounded-full border border-slate-300 bg-white px-4 text-sm text-[#14171A] placeholder:text-slate-400 focus-visible:border-[#14171A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14171A]/20 disabled:cursor-not-allowed disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="min-h-11 shrink-0 touch-manipulation rounded-full bg-[#14171A] px-5 text-sm font-medium text-white transition-colors hover:bg-[#262B30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14171A] focus-visible:ring-offset-2 focus-visible:ring-offset-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Asking…" : "Ask"}
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700"
        >
          {error}
        </p>
      )}

      {response && !loading && (
        <div
          aria-live="polite"
          className="space-y-2 rounded-xl border border-slate-200/80 bg-[#F4F5F6] p-3.5 text-sm text-[#14171A]"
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
                aria-label={isSpeaking ? "Stop reading answer" : "Listen to answer"}
                className={`min-h-9 shrink-0 touch-manipulation rounded-full border px-3 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14171A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4F5F6] ${
                  isSpeaking
                    ? "border-[#14171A] bg-[#14171A] text-white"
                    : "border-slate-300 bg-white text-[#14171A] hover:border-slate-400"
                }`}
              >
                {isSpeaking ? "Stop" : "Listen"}
              </button>
            )}
          </div>
          {response.safety_reminder && (
            <p className="text-xs font-medium text-amber-800">
              {response.safety_reminder}
            </p>
          )}
          {response.disclaimer && (
            <p className="text-[11px] text-slate-500">{response.disclaimer}</p>
          )}
        </div>
      )}
    </section>
  );
}
