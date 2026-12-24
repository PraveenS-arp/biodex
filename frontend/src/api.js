const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

async function parseErrorMessage(response) {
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
  return `Identification failed (HTTP ${response.status}). Please try again.`;
}

export async function identifySpecies(file) {
  const formData = new FormData();
  formData.append("file", file);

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
    const message = await parseErrorMessage(response);
    throw new Error(message);
  }

  return response.json();
}
