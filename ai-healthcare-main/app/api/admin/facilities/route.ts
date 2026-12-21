import { getDatabase } from "@/lib/database";
import { requireAdminKey } from "@/lib/admin-auth";

export const runtime = "nodejs";

const serviceOptions = [
  "Emergency",
  "Diagnostics",
  "ICU",
  "Surgery",
  "Ayushman Bharat",
];

export async function GET() {
  const rows = getDatabase()
    .prepare("SELECT id, availability, services FROM hospitals ORDER BY name")
    .all() as unknown as Array<{
    id: string;
    availability: string;
    services: string;
  }>;
  return Response.json({
    facilities: rows.map((row) => ({
      id: row.id,
      availability: row.availability,
      services: JSON.parse(row.services) as string[],
    })),
    serviceOptions,
  });
}

export async function PATCH(request: Request) {
  const unauthorized = requireAdminKey(request);
  if (unauthorized) return unauthorized;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }
  const { hospitalId, availability, services } = body;
  if (
    typeof hospitalId !== "string" ||
    (availability !== "Available" && availability !== "Limited") ||
    !Array.isArray(services) ||
    services.some(
      (service) =>
        typeof service !== "string" || !serviceOptions.includes(service),
    )
  ) {
    return Response.json({ error: "Choose a facility, valid availability, and supported services." }, { status: 400 });
  }
  const db = getDatabase();
  const hospitalExists = db
    .prepare("SELECT 1 AS found FROM hospitals WHERE id = ?")
    .get(hospitalId);
  if (!hospitalExists) {
    return Response.json({ error: "Facility was not found." }, { status: 404 });
  }
  db.prepare("UPDATE hospitals SET availability = ?, services = ? WHERE id = ?").run(
    availability,
    JSON.stringify([...new Set(services)]),
    hospitalId,
  );
  return Response.json({ saved: true, hospitalId, availability, services });
}
