import { isGoogleSpeechConfigured } from "@/lib/google-speech";

export const runtime = "nodejs";

export async function GET() {
  return Response.json(
    { googleCloudEnabled: isGoogleSpeechConfigured() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
