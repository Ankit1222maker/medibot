import { triageSymptoms, type Language } from "@/lib/ai";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const { message, language } = body;
  if (
    typeof message !== "string" ||
    !message.trim() ||
    message.length > 2000 ||
    (language !== undefined && language !== "en" && language !== "hi")
  ) {
    return Response.json({ error: "Enter a message up to 2,000 characters and choose English or Hindi." }, { status: 400 });
  }
  const result = await triageSymptoms(message.trim(), (language as Language) || "en");
  return Response.json(result);
}
