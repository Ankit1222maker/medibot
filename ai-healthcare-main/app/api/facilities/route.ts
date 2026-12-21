import { listFacilities } from "@/lib/healthcare";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const facilities = listFacilities({
    city: searchParams.get("city") || undefined,
    category: searchParams.get("category") || undefined,
    specialty: searchParams.get("specialty") || undefined,
  });
  return Response.json({ facilities });
}
