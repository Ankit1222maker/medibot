import { callGoogleSpeechApi, isGoogleSpeechConfigured } from "@/lib/google-speech";
import { guardSpeechRequest } from "@/lib/speech-request-guard";

export const runtime = "nodejs";

const maximumRequestBytes = 2 * 1024 * 1024;
const maximumAudioBytes = 1024 * 1024;

export async function POST(request: Request) {
  const rejected = guardSpeechRequest(request, "transcribe");
  if (rejected) return rejected;
  if (!isGoogleSpeechConfigured()) {
    return Response.json(
      { error: "Google Cloud speech is not configured. Use browser speech or set the server API key." },
      { status: 503 },
    );
  }
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maximumRequestBytes) {
    return Response.json({ error: "Voice recording is too large; keep recordings under 30 seconds." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Send a valid multipart voice recording." }, { status: 400 });
  }
  const audio = formData.get("audio");
  const language = formData.get("language");
  if (
    !(audio instanceof File) ||
    audio.size === 0 ||
    audio.size > maximumAudioBytes ||
    audio.type !== "audio/webm" ||
    (language !== "en" && language !== "hi")
  ) {
    return Response.json({ error: "Provide a WebM/Opus recording under 1 MB and select English or Hindi." }, { status: 400 });
  }

  let response: Response;
  try {
    response = await callGoogleSpeechApi("speech:recognize", {
      config: {
        encoding: "WEBM_OPUS",
        sampleRateHertz: 48_000,
        languageCode: language === "hi" ? "hi-IN" : "en-IN",
        enableAutomaticPunctuation: true,
      },
      audio: { content: Buffer.from(await audio.arrayBuffer()).toString("base64") },
    });
  } catch (error) {
    console.error(
      "Google Cloud speech recognition request failed:",
      error instanceof Error ? error.message : "unknown provider error",
    );
    return Response.json({ error: "Speech recognition service is unavailable. Try again or type your message." }, { status: 502 });
  }

  let result: {
    error?: { message?: string };
    results?: Array<{ alternatives?: Array<{ transcript?: string }> }>;
  };
  try {
    result = (await response.json()) as typeof result;
  } catch {
    console.error("Google Cloud speech recognition returned a non-JSON response.");
    return Response.json({ error: "Speech recognition service returned an invalid response." }, { status: 502 });
  }
  if (!response.ok) {
    console.error("Google Cloud speech recognition returned HTTP", response.status);
    return Response.json(
      { error: "Speech recognition could not process this recording. Try again or type your message." },
      { status: 502 },
    );
  }
  const transcript = result.results
    ?.map((item) => item.alternatives?.[0]?.transcript?.trim() ?? "")
    .filter(Boolean)
    .join(" ");
  if (!transcript) {
    return Response.json({ error: "No speech was recognized. Try a clearer, shorter recording." }, { status: 422 });
  }
  return Response.json({ transcript }, { headers: { "Cache-Control": "no-store" } });
}
