export const FIELD_LOG_KEY = "biodex_field_log_v1";
export const MAX_FIELD_LOG_ENTRIES = 40;
export const TOTAL_SPECIES_COUNT = 20;

function isQuotaError(error) {
  return (
    error instanceof DOMException &&
    (error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED")
  );
}

function writeEntries(entries) {
  const trimmed = entries.slice(0, MAX_FIELD_LOG_ENTRIES);
  try {
    localStorage.setItem(FIELD_LOG_KEY, JSON.stringify(trimmed));
    return trimmed;
  } catch (err) {
    if (!isQuotaError(err)) {
      return trimmed;
    }
    // Retry 1: drop thumbnail from the newest entry
    const withoutNewestThumb = trimmed.map((item, idx) =>
      idx === 0 ? { ...item, thumbnail: null } : item
    );
    try {
      localStorage.setItem(FIELD_LOG_KEY, JSON.stringify(withoutNewestThumb));
      return withoutNewestThumb;
    } catch {
      // Retry 2: drop all thumbnails so sightings still persist
      const withoutAllThumbs = trimmed.map((item) => ({
        ...item,
        thumbnail: null,
      }));
      try {
        localStorage.setItem(FIELD_LOG_KEY, JSON.stringify(withoutAllThumbs));
        return withoutAllThumbs;
      } catch {
        return getFieldLog();
      }
    }
  }
}

export function getFieldLog() {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(FIELD_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addSighting(entry) {
  const current = getFieldLog();
  const next = [entry, ...current].slice(0, MAX_FIELD_LOG_ENTRIES);
  return writeEntries(next);
}

export function removeSighting(id) {
  const current = getFieldLog();
  const next = current.filter((item) => item.id !== id);
  return writeEntries(next);
}

export function clearFieldLog() {
  try {
    window.localStorage.removeItem(FIELD_LOG_KEY);
  } catch {
    // Ignore storage removal errors in restricted browsing modes.
  }
  return [];
}

export function getDiscoveredCount(entries) {
  if (!Array.isArray(entries)) return 0;
  const uniqueIds = new Set();
  for (const item of entries) {
    if (item?.status === "identified" && item?.speciesId) {
      uniqueIds.add(item.speciesId);
    }
  }
  return Math.min(uniqueIds.size, TOTAL_SPECIES_COUNT);
}

export function compressThumbnail(file, maxWidth = 120, quality = 0.6) {
  return new Promise((resolve) => {
    if (!file || typeof document === "undefined") {
      resolve(null);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch {
        resolve(null);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };

    img.src = objectUrl;
  });
}

export function formatRelativeTime(timestamp) {
  const value = Number(timestamp);
  if (!Number.isFinite(value)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - value) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(value).toLocaleDateString();
}
