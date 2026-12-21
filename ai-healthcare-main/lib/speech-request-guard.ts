type RateBucket = { count: number; resetAt: number };

const buckets = new Map<string, RateBucket>();

export function guardSpeechRequest(
  request: Request,
  feature: "transcribe" | "synthesize",
): Response | null {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) {
        return Response.json({ error: "Cross-origin speech requests are not allowed." }, { status: 403 });
      }
    } catch {
      return Response.json({ error: "Invalid request origin." }, { status: 403 });
    }
  }

  const now = Date.now();
  const forwardedIp = request.headers.get("x-real-ip")
    ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? "unknown";
  const key = `${feature}:${forwardedIp}`;
  const limit = feature === "transcribe" ? 6 : 30;
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    if (buckets.size > 5000) {
      for (const [bucketKey, value] of buckets) {
        if (value.resetAt <= now) buckets.delete(bucketKey);
      }
    }
    buckets.set(key, { count: 1, resetAt: now + 60_000 });
    return null;
  }
  if (bucket.count >= limit) {
    return Response.json(
      { error: "Too many voice requests. Please wait a minute and try again." },
      { status: 429, headers: { "Retry-After": String(Math.ceil((bucket.resetAt - now) / 1000)) } },
    );
  }
  bucket.count += 1;
  return null;
}
