const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

async function parseErrorMessage(response, fallbackLabel = "Request failed") {
  try {
    const data = await response.json();
    if (typeof data?.message === "string" && data.message.trim()) {
      return data.message;
    }
    if (typeof data?.detail === "string" && data.detail.trim()) {
      return data.detail;
    }
  } catch {
    // Response body is not JSON; fall through to default message.
  }

  if (response.status === 413) {
    return "Image exceeds the 5 MB limit. Please choose a smaller file.";
  }
  if (response.status === 400) {
    return "Invalid image file. Please upload a valid JPEG, PNG, or WebP photo.";
  }
  return `${fallbackLabel} (HTTP ${response.status}). Please try again.`;
}

export async function identifySpecies(file, { includeGradCam = false } = {}) {
  const formData = new FormData();
  formData.append("file", file);
  if (includeGradCam) {
    formData.append("include_gradcam", "true");
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/identify`, {
      method: "POST",
      body: formData,
    });
  } catch {
    throw new Error(
      "Could not reach the BioDex server. Check that the backend is running."
    );
  }

  if (!response.ok) {
    const message = await parseErrorMessage(response, "Identification failed");
    throw new Error(message);
  }

  return response.json();
}

export async function askFieldGuide(speciesId, question, confidence = null) {
  const body = {
    species_id: speciesId,
    question: question.trim(),
  };
  if (typeof confidence === "number" && Number.isFinite(confidence)) {
    body.confidence = confidence;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}/ask`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Could not reach the BioDex server. Check that the backend is running."
    );
  }

  if (!response.ok) {
    const message = await parseErrorMessage(response, "Question failed");
    throw new Error(message);
  }

  return response.json();
}
