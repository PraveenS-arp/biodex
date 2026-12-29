import { useCallback, useEffect, useState } from "react";

const NATURAL_FEMALE_HINTS = [
  "neerja",
  "aria",
  "jenny",
  "sonia",
  "libby",
  "samantha",
  "google uk english female",
  "google us english",
];

const LEGACY_FEMALE_HINTS = [
  "heera",
  "zira",
  "hazel",
  "susan",
  "female",
];

function getSupported() {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

// Warm up voices early so Chrome/Android have them ready on the first tap.
if (getSupported() && "onvoiceschanged" in window.speechSynthesis) {
  window.speechSynthesis.addEventListener("voiceschanged", () => {
    window.speechSynthesis.getVoices();
  });
}

function matchesAny(voice, hints) {
  const name = (voice.name || "").toLowerCase();
  return hints.some((hint) => name.includes(hint));
}

function pickPokedexVoice() {
  const voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) return null;

  const isEnIn = (v) => (v.lang || "").toLowerCase().startsWith("en-in");
  const isEn = (v) => (v.lang || "").toLowerCase().startsWith("en");

  const selectors = [
    (v) => isEnIn(v) && matchesAny(v, NATURAL_FEMALE_HINTS),
    (v) => isEnIn(v) && matchesAny(v, LEGACY_FEMALE_HINTS),
    (v) => isEn(v) && matchesAny(v, NATURAL_FEMALE_HINTS),
    (v) => isEn(v) && matchesAny(v, LEGACY_FEMALE_HINTS),
    isEnIn,
    isEn,
  ];

  for (const match of selectors) {
    const found = voices.find(match);
    if (found) return found;
  }
  return null;
}

function playPokedexChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq, startOffset, duration, type = "sine") => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.06, now + startOffset + 0.01);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        now + startOffset + duration
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.01);
    };

    playTone(880, 0, 0.055, "triangle");
    playTone(1318.5, 0.06, 0.075, "sine");

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 250);
  } catch {
    // Ignore audio context errors so speech always proceeds normally.
  }
}

export function sanitizeForSpeech(text) {
  if (typeof text !== "string") return "";
  return text
    .replaceAll(/⚠️|⚠|✓|✔|🔊|⏹/g, " ")
    .replaceAll(/[*_`#]/g, "")
    .replaceAll(/[—–]/g, ", ")
    .replaceAll(/\b([A-Za-z]+)\s*\/\s*([A-Za-z]+)\b/g, "$1 or $2")
    .replaceAll(/\be\.g\./gi, "for example")
    .replaceAll(/\bvs\.?\b/gi, "versus")
    .replaceAll(/\s+/g, " ")
    .trim();
}

export function useSpeech() {
  const isSupported = getSupported();
  const [isSpeaking, setIsSpeaking] = useState(false);

  const stop = useCallback(() => {
    if (!getSupported()) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
  }, []);

  const speak = useCallback((text) => {
    if (!getSupported()) return;
    const clean = sanitizeForSpeech(text);
    if (!clean) return;

    window.speechSynthesis.cancel();
    playPokedexChime();

    const utterance = new window.SpeechSynthesisUtterance(clean);
    const voice = pickPokedexVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = "en-IN";
    }
    utterance.rate = 0.96;
    utterance.pitch = 1.03;

    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  }, []);

  useEffect(() => {
    if (!isSupported) return undefined;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.speechSynthesis.cancel();
    };
  }, [isSupported]);

  return { isSupported, isSpeaking, speak, stop };
}
