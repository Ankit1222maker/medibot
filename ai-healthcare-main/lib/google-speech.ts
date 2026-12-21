const speechApiKey = () => process.env.GOOGLE_CLOUD_SPEECH_API_KEY;

export function isGoogleSpeechConfigured() {
  return Boolean(speechApiKey());
}

export async function callGoogleSpeechApi(
  api: "speech:recognize" | "text:synthesize",
  body: Record<string, unknown>,
) {
  const key = speechApiKey();
  if (!key) throw new Error("Google Cloud speech is not configured.");

  const endpoint =
    api === "speech:recognize"
      ? "https://speech.googleapis.com/v1/speech:recognize"
      : "https://texttospeech.googleapis.com/v1/text:synthesize";
  return fetch(`${endpoint}?key=${encodeURIComponent(key)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25_000),
    cache: "no-store",
  });
}
