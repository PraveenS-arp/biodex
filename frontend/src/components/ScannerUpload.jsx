import { useEffect, useRef, useState } from "react";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPT_ATTR = ALLOWED_TYPES.join(",");

function formatSize(bytes) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function ScannerUpload({
  onFileSelect,
  disabled = false,
  inputId,
}) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [error, setError] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);

  useEffect(() => {
    if (!previewUrl) return;
    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const resetInputs = () => {
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (cameraInputRef.current) cameraInputRef.current.value = "";
  };

  const validateFile = (file) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return "Unsupported format. Please select a JPEG, PNG, or WebP image.";
    }
    if (file.size > MAX_FILE_SIZE) {
      return "Image exceeds the 5 MB limit. Please choose a smaller file.";
    }
    return null;
  };

  const handleFile = (file) => {
    if (disabled || !file) return;

    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      setSelectedFile(null);
      setPreviewUrl(null);
      resetInputs();
      onFileSelect?.(null);
      return;
    }

    setError(null);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    onFileSelect?.(file);
  };

  const handleInputChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    handleFile(file);
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (!disabled) setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = event.dataTransfer.files?.[0];
    handleFile(file);
  };

  const handleClear = () => {
    setError(null);
    setSelectedFile(null);
    setPreviewUrl(null);
    resetInputs();
    onFileSelect?.(null);
  };

  return (
    <div className="w-full space-y-2.5">
      <input
        id={inputId}
        ref={fileInputRef}
        type="file"
        accept={ACCEPT_ATTR}
        onChange={handleInputChange}
        disabled={disabled}
        className="hidden"
        aria-label="Choose image file"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleInputChange}
        disabled={disabled}
        className="hidden"
        aria-label="Take photo with camera"
      />

      {!previewUrl ? (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`flex flex-col gap-4 rounded-xl border bg-white p-4 transition-colors lg:flex-row lg:items-center lg:justify-between lg:px-5 lg:py-3.5 ${
            disabled
              ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60"
              : isDragging
                ? "border-[#4B6373] bg-[#4B6373]/5"
                : "border-slate-200/80 hover:border-slate-400"
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F5F6] text-[#4B6373]">
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.75}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
                />
              </svg>
            </div>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#14171A]">
                Drop a species photo here
              </p>
              <p className="text-xs text-slate-500">
                JPEG, PNG, or WebP · Max 5 MB
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center lg:shrink-0">
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-11 touch-manipulation rounded-full bg-[#14171A] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#262B30] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14171A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Choose Image
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => cameraInputRef.current?.click()}
              className="min-h-11 touch-manipulation rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-[#14171A] transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14171A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Take Photo
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="h-14 w-18 shrink-0 overflow-hidden rounded-lg border border-slate-900/10 bg-[#F4F5F6]">
              <img
                src={previewUrl}
                alt={
                  selectedFile
                    ? `Preview of ${selectedFile.name}`
                    : "Selected preview"
                }
                className="h-full w-full object-cover"
              />
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[#14171A]">
                {selectedFile?.name}
              </p>
              {selectedFile && (
                <p className="text-xs tabular-nums text-slate-500">
                  {formatSize(selectedFile.size)}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={handleClear}
            className="min-h-11 shrink-0 touch-manipulation rounded-full border border-slate-300 bg-white px-5 py-2 text-sm font-medium text-[#14171A] transition-colors hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14171A] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Retake
          </button>
        </div>
      )}

      {error && (
        <p
          aria-live="polite"
          className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700"
        >
          {error}
        </p>
      )}
    </div>
  );
}
