import { summarizeMedicalReport, type Language } from "@/lib/ai";

export const runtime = "nodejs";

export async function POST(request: Request) {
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
    text.length > 50_000 ||
    (language !== undefined && language !== "en" && language !== "hi")
  ) {
    return Response.json({ error: "Provide extracted report text up to 50,000 characters." }, { status: 400 });
  }
  const result = await summarizeMedicalReport(
    text.trim(),
    (language as Language) || "en",
  );
  return Response.json(result);
}
