export function requireAdminKey(request: Request): Response | null {
  const expectedKey = process.env.ADMIN_API_KEY;
  if (!expectedKey) {
    if (process.env.NODE_ENV !== "production") return null;
    return Response.json(
      { error: "Admin writes are disabled until ADMIN_API_KEY is configured." },
      { status: 503 },
    );
  }
  const authorization = request.headers.get("authorization");
  if (authorization !== `Bearer ${expectedKey}`) {
    return Response.json({ error: "Valid administrator credentials are required." }, { status: 401 });
  }
  return null;
}
