import { callGoogleSpeechApi, isGoogleSpeechConfigured } from "@/lib/google-speech";
import { guardSpeechRequest } from "@/lib/speech-request-guard";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const rejected = guardSpeechRequest(request, "synthesize");
  if (rejected) return rejected;
  if (!isGoogleSpeechConfigured()) {
    return Response.json(
      { error: "Google Cloud speech is not configured. Use a device voice or set the server API key." },
      { status: 503 },
    );
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const { text, language } = body;
  if (
    typeof text !== "string" ||
    !text.trim() ||
    text.length > 2000 ||
    (language !== "en" && language !== "hi")
  ) {
    return Response.json({ error: "Provide reply text up to 2,000 characters and choose English or Hindi." }, { status: 400 });
  }

  let response: Response;
  try {
    response = await callGoogleSpeechApi("text:synthesize", {
      input: { text: text.trim() },
      voice: {
        languageCode: language === "hi" ? "hi-IN" : "en-IN",
        name: language === "hi" ? "hi-IN-Standard-A" : "en-IN-Standard-A",
        ssmlGender: "FEMALE",
      },
      audioConfig: { audioEncoding: "MP3" },
    });
  } catch (error) {
    console.error(
      "Google Cloud speech synthesis request failed:",
      error instanceof Error ? error.message : "unknown provider error",
    );
    return Response.json({ error: "Speech synthesis service is unavailable. Try the device voice." }, { status: 502 });
  }

  let result: { error?: { message?: string }; audioContent?: string };
  try {
    result = (await response.json()) as typeof result;
  } catch {
    console.error("Google Cloud speech synthesis returned a non-JSON response.");
    return Response.json({ error: "Speech synthesis service returned an invalid response." }, { status: 502 });
  }
  if (!response.ok || !result.audioContent) {
    console.error("Google Cloud speech synthesis returned HTTP", response.status);
    return Response.json({ error: "Could not synthesize this reply. Try the device voice." }, { status: 502 });
  }
  return new Response(Buffer.from(result.audioContent, "base64"), {
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-store",
    },
  });
}
